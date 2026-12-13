export const maxCardPhoto = 600000;
export const validCardPhoto = photo => typeof photo === 'string' && photo.length <= maxCardPhoto
  && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(photo);

export async function prepareCardPhoto(file) {
  if (!file || file.size > 25 * 1024 * 1024) throw new Error('Tria una foto de menys de 25 MB.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise((resolve,reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error('No s’ha pogut obrir la foto. Prova amb una imatge JPG o PNG.'));
      image.src = url;
    });
    if (!image.naturalWidth || !image.naturalHeight) throw new Error('La foto està buida.');
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No s’ha pogut preparar la foto en aquest dispositiu.');
    for (const limit of [1600,1280,1000]) {
      const scale = Math.min(1,limit / Math.max(image.naturalWidth,image.naturalHeight));
      canvas.width = Math.max(1,Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1,Math.round(image.naturalHeight * scale));
      context.fillStyle = '#ffffff'; context.fillRect(0,0,canvas.width,canvas.height);
      context.drawImage(image,0,0,canvas.width,canvas.height);
      for (const quality of [.9,.8,.7]) {
        const photo = canvas.toDataURL('image/jpeg',quality);
        if (validCardPhoto(photo)) return photo;
      }
    }
    throw new Error('La foto ocupa massa espai. Prova de fotografiar només la targeta.');
  } finally { URL.revokeObjectURL(url); }
}
