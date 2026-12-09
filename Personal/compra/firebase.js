import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.13.0/firebase-app.js';
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'https://www.gstatic.com/firebasejs/12.13.0/firebase-auth.js';
import { initializeFirestore } from 'https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js';

const config = {
  apiKey: 'AIzaSyAxju65FJ1QnAJbg9bIwMF565NEDxJfQt0',
  authDomain: 'llista-compra-5fa49.firebaseapp.com',
  projectId: 'llista-compra-5fa49',
  storageBucket: 'llista-compra-5fa49.firebasestorage.app',
  messagingSenderId: '1019841591879',
  appId: '1:1019841591879:web:0bc09fe2275f723aa84f62',
  measurementId: 'G-CP1FPTTZS9',
};

const app = initializeApp(config, 'marcbook-compra');
export const auth = getAuth(app);
export const db = initializeFirestore(app, {
  experimentalForceLongPolling:true
});
export const observeAccount = listener => onAuthStateChanged(auth, listener);
export const login = () => signInWithPopup(auth, new GoogleAuthProvider());
export const logout = () => signOut(auth);
