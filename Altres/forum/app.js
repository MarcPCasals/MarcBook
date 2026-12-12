import * as api from "./store.js";

import { deviceAlerts } from "./push.js";
const $ = (id) => document.getElementById(id);
const show = (id, visible) => {
  $(id).hidden = !visible;
};
const escape = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const normalize = (value) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
const formatCode = (code) => code.match(/.{1,4}/g).join(" ");
const byTime = (a, b) =>
  (a.created?.toMillis() ?? Date.now()) -
    (b.created?.toMillis() ?? Date.now()) || a.id.localeCompare(b.id);
let user,
  rooms = [],
  room,
  rows = [],
  active,
  answers = [],
  repliesReady = false,
  jumpToTeacher = false,
  voted = false,
  filter = "all",
  mode = "",
  preferred = "";
let offClasses = () => {},
  offThreads = () => {},
  offDetail = [],
  loading = true,
  readyVotes = false,
  timer;
let threadsById = new Map();
let childrenById = new Map();
const selected = () => threadsById.get(active);
const childrenOf = (id) => childrenById.get(id) ?? [];
function indexThreads(data) {
  rows = data;
  threadsById = new Map(data.map((r) => [r.id, r]));
  childrenById = new Map();
  for (const r of data) {
    if (!r.parentId) continue;
    if (!childrenById.has(r.parentId)) childrenById.set(r.parentId, []);
    childrenById.get(r.parentId).push(r);
  }
}
const owner = () => room?.owner === user?.uid;
function message(e) {
  if (e.code === "permission-denied")
    return "Accés denegat. Comprova el codi de classe i els permisos del compte.";
  if (e.code === "auth/popup-blocked")
    return "Permet la finestra d’accés amb Google i torna-ho a provar.";
  if (e.code === "auth/popup-closed-by-user")
    return "S’ha tancat la finestra d’accés.";
  return "No s’ha pogut completar l’acció. Comprova la connexió i torna-ho a provar.";
}
function notify(text) {
  clearTimeout(timer);
  $("notice").textContent = text;
  show("notice", Boolean(text));
  if (text) timer = setTimeout(() => show("notice", false), 10000);
}
const fail = (e) => notify(message(e));
async function perform(button, work) {
  button.disabled = true;
  try {
    await work();
  } catch (e) {
    fail(e);
  } finally {
    button.disabled = false;
  }
}
function stopDetail() {
  offDetail.forEach((stop) => stop());
  offDetail = [];
  active = null;
  answers = [];
  repliesReady = false;
  jumpToTeacher = false;
  voted = false;
  readyVotes = false;
  $("reply-form").reset();
}
function board() {
  stopDetail();
  show("detail", false);
  show("board", Boolean(room));
}
function drawRooms() {
  $("rooms").innerHTML = rooms
    .map(
      (r) =>
        '<button data-room="' +
        escape(r.id) +
        '" aria-current="' +
        (room?.id === r.id) +
        '">' +
        escape(r.name) +
        "</button>",
    )
    .join("");
}
const push = deviceAlerts($("device-push"), $("device-status"));
const inboxRooms = new Map();
const baseTitle = document.title;
let routeVersion = 0;
function drawInbox() {
  const entries = [];
  for (const item of inboxRooms.values()) {
    for (const r of item.threads) {
      if ((r.requestedBy ?? r.author) !== user?.uid)
        entries.push({ ...r, room: item.room });
    }
  }
  entries.sort(
    (a, b) =>
      (b.requestedAt ?? b.created)?.toMillis() -
      (a.requestedAt ?? a.created)?.toMillis(),
  );
  const n = entries.length;
  const heading =
    n === 1
      ? "1 fil espera la teva resposta"
      : n + " fils esperen la teva resposta";
  const summary = n
    ? "Avisos al professor · " + heading
    : "Avisos al professor";
  if ($("inbox-summary").textContent !== summary)
    $("inbox-live").textContent = n ? heading : "";
  $("inbox-summary").textContent = summary;
  document.title = n ? "(" + n + ") " + baseTitle : baseTitle;
  show("teacher-inbox", inboxRooms.size > 0);
  $("teacher-inbox").classList.toggle("has-alerts", n > 0);
  $("inbox-list").innerHTML =
    entries
      .map(
        (r) =>
          `<button data-alert="${escape(r.id)}" data-class="${escape(r.room.id)}">${escape(r.title)}<small>${escape(r.room.name)}</small></button>`,
      )
      .join("") || "<small>Cap fil pendent de resposta.</small>";
}
function syncInbox(owned) {
  const ids = new Set(owned.map((r) => r.id));
  for (const [id, item] of inboxRooms)
    if (!ids.has(id)) {
      item.stop();
      inboxRooms.delete(id);
    }
  for (const r of owned) {
    if (inboxRooms.has(r.id)) continue;
    const item = { room: r, threads: [], loaded: false };
    inboxRooms.set(r.id, item);
    item.stop = api.watchTeacherRequests(
      r.id,
      (data) => {
        if (inboxRooms.get(r.id) !== item) return;
        if (item.loaded) {
          const previous = new Map(
            item.threads.map((thread) => [thread.id, thread.requestedAt]),
          );
          const fresh = data.some(
            (thread) =>
              (thread.requestedBy ?? thread.author) !== user.uid &&
              (!previous.has(thread.id) ||
                (thread.requestedAt &&
                  !thread.requestedAt.isEqual(
                    previous.get(thread.id) ?? thread.created,
                  ))),
          );
          if (fresh) notify("Nou missatge al professor · " + r.name);
        }
        item.threads = data;
        item.loaded = true;
        drawInbox();
      },
      fail,
    );
  }
  if (owned.length) push.prepare(user.uid, owned[0].id);
  drawInbox();
}
function goToAlert(target, id) {
  $("teacher-inbox").open = false;
  if (room?.id === target.id && threadsById.has(id)) openThread(id);
  else selectRoom(target, id);
}
async function followPush() {
  const id = /^#avis=([A-Za-z0-9]{20})$/.exec(location.hash)?.[1];
  if (!id || !user || !rooms.length) return;
  const version = ++routeVersion,
    viewer = user;
  const owned = rooms.filter((r) => r.owner === viewer.uid);
  try {
    const matches = await Promise.all(
      owned.map(async (r) => ((await api.lookupThread(r.id, id)) ? r : null)),
    );
    if (user !== viewer || version !== routeVersion) return;
    history.replaceState(null, "", location.pathname + location.search);
    const target = matches.find(Boolean);
    if (target) goToAlert(target, id);
    else
      notify(
        "Aquest avís correspon a un altre compte o ja no està disponible.",
      );
  } catch (e) {
    if (user === viewer) fail(e);
  }
}
window.addEventListener("hashchange", followPush);
let sidebarExpanded = true;
function drawSidebar() {
  const folded = Boolean(room) && !sidebarExpanded;
  const toggle = $("sidebar-toggle");
  $("workspace").classList.toggle("menu-folded", folded);
  toggle.setAttribute("aria-expanded", String(!folded));
  toggle.setAttribute(
    "aria-label",
    folded ? "Obre el menú lateral" : "Plega el menú lateral",
  );
  $("sidebar-toggle-label").textContent = folded ? "Menú" : "Plega el menú";
  show("sidebar-tools", Boolean(room));
  show("class-shortcuts", Boolean(room) && !folded);
  show("class-nav", !folded);
}
$("sidebar-toggle").onclick = () => {
  sidebarExpanded = !sidebarExpanded;
  drawSidebar();
};
function selectRoom(next, alertThread = null) {
  offThreads();
  room = next;
  indexThreads([]);
  $("class-nav").classList.toggle("with-room", Boolean(room));
  $("class-switch").textContent = room ? room.name + " ▾" : "";
  $("class-switch").setAttribute(
    "aria-label",
    "Canvia de classe. " + (room?.name ?? ""),
  );
  $("class-switch").setAttribute("aria-expanded", "false");
  show("class-switch", Boolean(room));
  drawSidebar();
  show("mobile-share", Boolean(room) && owner());
  $("extras").open = false;
  (owner() && room ? $("filters") : $("status-filters")).append(
    document.querySelector('[data-filter="teacher"]'),
  );
  loading = true;
  filter = "all";
  $("tag").innerHTML = '<option value="">Totes les etiquetes</option>';
  $("search").value = "";
  board();
  drawRooms();
  show("no-room", !room);
  if (!room) return;
  $("room-title").textContent = room.name;
  show("share", owner());
  drawList();
  offThreads = api.watchThreads(
    room,
    (data) => {
      loading = false;
      indexThreads(data);
      drawList();
      if (alertThread && threadsById.has(alertThread)) {
        openThread(alertThread);
        alertThread = null;
      } else if (active && selected()) drawDetail();
    },
    (e) => {
      loading = false;
      drawList();
      $("results").textContent = "No s’han pogut carregar els dubtes.";
      fail(e);
    },
  );
}
function teacherBadge(r) {
  return r.teacherReplied
    ? `<button type="button" class="pill teacher-replied" data-teacher-reply="${escape(r.id)}" aria-label="El professor ha respost · Ves a l’última resposta del professor a «${escape(r.title)}»" title="Ves a l’última resposta del professor">El professor ha respost</button>`
    : "";
}
function pills(r) {
  const target =
    r.kind === "topic"
      ? '<span class="pill tag">Tema</span>'
      : r.target === "teacher"
        ? '<span class="pill teacher">Per al professor</span>'
        : '<span class="pill">Per als companys</span>';
  return (
    '<span class="pills">' +
    (r.accepted ? '<span class="pill solved">✓ Resolt</span>' : "") +
    target +
    teacherBadge(r) +
    (r.tag ? '<span class="pill tag">' + escape(r.tag) + "</span>" : "") +
    "</span>"
  );
}
function byline(r) {
  const date = r.created?.toDate();
  return (
    escape(r.name) +
    (r.author === room.owner ? " · Professor" : "") +
    (date
      ? " · " +
        escape(
          date.toLocaleDateString("ca", { day: "numeric", month: "short" }),
        )
      : "")
  );
}
const messageDate = new Intl.DateTimeFormat("ca", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
function messageAuthor(r) {
  const date = r.created?.toDate();
  return `<span class="message-author"><strong>${escape(r.name)}</strong>
    ${r.author === room.owner ? '<span class="pill teacher-role">Professor</span>' : ""}
    ${date ? `<time datetime="${date.toISOString()}">${escape(messageDate.format(date))}</time>` : ""}
  </span>`;
}
function replyCount(count) {
  return count === 1 ? "1 resposta" : `${count} respostes`;
}
function drawList() {
  const last = $("tag").value;
  const tags = [...new Set(rows.map((r) => r.tag).filter(Boolean))].sort(
    (a, b) => a.localeCompare(b, "ca"),
  );
  $("tag").innerHTML =
    '<option value="">Totes les etiquetes</option>' +
    tags.map((t) => "<option>" + escape(t) + "</option>").join("");
  if (tags.includes(last)) $("tag").value = last;
  document
    .querySelectorAll("[data-filter]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.filter === filter)),
    );
  const words = normalize($("search").value).split(/\s+/).filter(Boolean);
  const matches = rows
    .filter((r) => {
      if ($("tag").value && r.tag !== $("tag").value) return false;
      if (filter === "mine" && (r.author !== user.uid || r.kind === "topic"))
        return false;
      if (
        filter === "peers" &&
        (r.kind === "topic" ||
          r.author === user.uid ||
          r.author === room.owner ||
          r.target !== "peers" ||
          r.count ||
          r.accepted)
      )
        return false;
      if (filter === "teacher" && !r.pending) return false;
      if (filter === "resolved" && !r.accepted) return false;
      const haystack = normalize(
        [r.title, r.body, r.tag, threadsById.get(r.parentId)?.title].join(" "),
      );
      return words.every((w) => haystack.includes(w));
    })
    .sort((a, b) => byTime(b, a));
  const extra = [];
  if ($("tag").value) extra.push($("tag").value);
  if (filter === "resolved") extra.push("Resolts");
  if (filter === "teacher" && !owner()) extra.push("Pendents del professor");
  $("filter-summary").textContent = extra.length
    ? "Filtres · " + extra.join(" · ")
    : "Més filtres";
  $("results").textContent = loading
    ? "Carregant els dubtes…"
    : matches.length + " " + (matches.length === 1 ? "fil" : "fils");
  $("threads").innerHTML = matches
    .map((r) => {
      const votes = r.voteCount ? " · Jo també (" + r.voteCount + ")" : "";
      const topic = r.kind === "topic";
      const nChildren = childrenOf(r.id).length;
      const count = topic ? nChildren : r.count;
      const label = topic
        ? count === 1
          ? "subtema"
          : "subtemes"
        : count === 1
          ? "resposta"
          : "respostes";
      const parent = threadsById.get(r.parentId);
      const context = parent
        ? " · Subtema de «" + escape(parent.title) + "»"
        : "";
      const branches =
        !topic && nChildren
          ? " · " + nChildren + (nChildren === 1 ? " subtema" : " subtemes")
          : "";
      return `<article class="thread-row">
        <span class="topic"><strong><button type="button" class="open-thread" data-thread="${escape(r.id)}">${escape(r.title)}</button></strong>${pills(r)}
          <span class="meta">${byline(r)}${votes}${context}${branches}</span>
        </span>
        <span class="reply-total"><b>${count}</b> ${label}</span>
      </article>`;
    })
    .join("");
  if (!loading && !matches.length)
    $("threads").innerHTML =
      '<p class="empty">' +
      (rows.length
        ? "Cap dubte coincideix amb aquesta cerca o filtre."
        : "Encara no hi ha cap dubte. Pots obrir el primer fil de la classe.") +
      "</p>";
}
function teacherReplyNav(replies, index) {
  const current = replies[index];
  const arrow = (target, direction, label, symbol) => `
    <button type="button" id="reply-${direction}-${escape(current.id)}"
      aria-label="${label}" title="${label}"
      ${target ? `data-answer-target="${escape(target.id)}"` : "disabled"}>${symbol}</button>`;
  return `<div class="teacher-reply-nav" role="group" aria-label="Respostes del professor">
    ${arrow(replies[index - 1], "prev", "Resposta anterior del professor", "←")}
    <span>${index + 1} de ${replies.length}</span>
    ${arrow(replies[index + 1], "next", "Resposta següent del professor", "→")}
  </div>`;
}
function drawDetail() {
  const r = selected();
  if (!r) return;
  const topic = r.kind === "topic";
  const mine = r.author === user.uid;
  const parent = threadsById.get(r.parentId);
  show("parent-link", Boolean(parent));
  if (parent) {
    $("parent-link").textContent = "← " + parent.title;
    $("parent-link").dataset.thread = parent.id;
  } else delete $("parent-link").dataset.thread;
  show("thread-actions", !topic);
  show("discussion", !topic);
  show("give-hint", !mine && !r.accepted && !topic);
  show("shared-count", mine && !topic);
  show("vote", !mine && !topic);
  const count = Math.max(0, (r.voteCount ?? 0) - (mine && voted ? 1 : 0));
  $("shared-count").textContent =
    count === 0
      ? "Encara ningú més ha marcat aquest dubte."
      : count === 1
        ? "1 company també té aquest dubte."
        : count + " companys també tenen aquest dubte.";
  $("question").innerHTML = `
    <h1>${escape(r.title)}</h1>
    <p class="body-copy">${escape(r.body)}</p>
    <footer class="question-footer">${messageAuthor(r)}${pills(r)}</footer>`;
  $("vote").textContent = "Jo també tinc aquest dubte · " + (r.voteCount ?? 0);
  $("vote").setAttribute("aria-pressed", String(voted));
  $("vote").disabled = !readyVotes;
  show("escalate", !r.accepted && !r.pending && !owner());
  const children = [...childrenOf(r.id)].sort((a, b) => byTime(b, a));
  $("children-title").textContent = children.length
    ? "Subtemes (" + children.length + ")"
    : "Subtemes";
  show("jump-subtopics", !topic && children.length > 0);
  $("jump-subtopics").textContent =
    "Ves als subtemes (" + children.length + ")";
  $("children").innerHTML = children
    .map(
      (child) =>
        `<article class="child-link">
          <strong><button type="button" class="open-thread" data-thread="${escape(child.id)}">${escape(child.title)}</button></strong>
          <span class="meta">${byline(child)} · ${replyCount(child.count ?? 0)}</span>
          ${teacherBadge(child)}${child.accepted ? ' <span class="pill solved">✓ Resolt</span>' : ""}
        </article>`,
    )
    .join("");
  if (topic && !children.length)
    $("children").innerHTML =
      '<p class="empty">Obre el primer subtema per plantejar una pregunta sobre aquest tema.</p>';
  if (topic) return;
  $("answers-title").textContent = r.count
    ? "Respostes (" + r.count + ")"
    : "Respostes";
  const ordered = [...answers].sort(
    (a, b) =>
      Number(b.id === r.accepted) - Number(a.id === r.accepted) || byTime(a, b),
  );
  const teacherReplies = answers.filter((a) => a.author === room.owner);
  const replyNav = new Map();
  if (teacherReplies.length > 1) {
    teacherReplies.forEach((reply, index) =>
      replyNav.set(reply.id, teacherReplyNav(teacherReplies, index)),
    );
  }
  const focusedReply = document.activeElement.matches(
    ".answer, .teacher-reply-nav button",
  )
    ? document.activeElement.id
    : "";
  $("answers").innerHTML =
    ordered
      .map((a) => {
        const chosen = r.accepted === a.id;
        return (
          `<article id="answer-${escape(a.id)}" tabindex="-1" class="answer${chosen ? " chosen" : ""}">
            <header class="answer-header">${messageAuthor(a)}
              ${chosen ? '<span class="pill solved">✓ Resposta que ha ajudat</span>' : ""}
              ${replyNav.get(a.id) ?? ""}
            </header>
            <p class="body-copy">${escape(a.body)}</p>` +
          (r.author === user.uid && !chosen
            ? '<button data-accept="' +
              escape(a.id) +
              '">' +
              (r.accepted
                ? "Tria aquesta resposta com a solució"
                : "M’ha ajudat · Marca el dubte com a resolt") +
              "</button>"
            : "") +
          "</article>"
        );
      })
      .join("") ||
    '<p class="empty">' +
      (r.count
        ? "Carregant les respostes…"
        : mine
          ? "Encara no has rebut cap resposta."
          : "Encara no hi ha respostes. Tens alguna pista?") +
      "</p>";
  if (focusedReply) $(focusedReply)?.focus({ preventScroll: true });
  focusTeacherReply();
}
function focusTeacherReply() {
  if (!jumpToTeacher || !repliesReady) return;
  jumpToTeacher = false;
  const latest = answers.findLast((reply) => reply.author === room.owner);
  if (!latest) {
    notify("No s’ha trobat el comentari del professor.");
    return;
  }
  focusAnswer(latest.id);
}
function focusAnswer(id) {
  const comment = $("answer-" + id);
  if (!comment) return;
  comment.focus({ preventScroll: true });
  comment.scrollIntoView({ block: "start" });
}
function openThread(id, teacherReply = false) {
  stopDetail();
  active = id;
  jumpToTeacher = teacherReply;
  show("detail", true);
  show("board", false);
  drawDetail();
  if (selected()?.kind !== "topic")
    offDetail = [
      api.watchReplies(
        room.id,
        id,
        (data, fromCache) => {
          answers = data.sort(byTime);
          repliesReady =
            !fromCache || (data.length > 0 && data.length >= selected()?.count);
          drawDetail();
        },
        fail,
      ),
      api.watchMyVote(
        room.id,
        id,
        (data) => {
          voted = data;
          readyVotes = true;
          drawDetail();
        },
        fail,
      ),
    ];
  $("back").focus({ preventScroll: teacherReply });
}
const dialogs = {
  create: [
    "Obre una classe",
    "Obre l’espai",
    '<label for="class-name">Nom de la classe</label><input id="class-name" required maxlength="70" placeholder="Ex. Ciències · 1r B">',
  ],
  join: [
    "Entra en una classe",
    "Entra a la classe",
    '<label for="code">Codi compartit pel professor</label><input id="code" required maxlength="24" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX XXXX XXXX XXXX">',
  ],
  share: [
    "Codi d’entrada",
    "Copia el codi",
    '<p>Comparteix aquest codi amb els alumnes de la classe.</p><output id="class-code"></output>',
  ],
  topic: [
    "Obre un tema",
    "Publica el tema",
    '<label for="title">Nom del tema</label><input id="title" required maxlength="140" placeholder="Ex. Els moviments de la Terra"><label for="body">Què hi voleu debatre?</label><textarea required id="body" maxlength="4000" rows="3"></textarea><label for="post-tag">UT o activitat (opcional)</label><input id="post-tag" list="known-tags" maxlength="80"><datalist id="known-tags"></datalist><small>Ho podrà llegir tota la classe.</small>',
  ],
  post: [
    "Escriu un dubte",
    "Publica el dubte",
    '<label for="title">La teva pregunta, en una frase</label><input id="title" required maxlength="140" placeholder="Posa un títol breu i concret"><label for="body">Què has provat? On t’has encallat?</label><textarea required id="body" maxlength="4000" rows="4"></textarea><label for="post-tag">UT o activitat (opcional)</label><input id="post-tag" maxlength="80" list="known-tags" placeholder="Ex. UT 1.2 · Activitat 4"><datalist id="known-tags"></datalist><fieldset><legend>A qui demanes ajuda?</legend><label><input type="radio" name="target" value="peers" checked> Als companys</label><label><input type="radio" name="target" value="teacher"> Al professor</label><small>Ho podrà llegir tota la classe.</small></fieldset>',
  ],
};
function openForm(next) {
  mode = next;
  const subtopic = mode === "subtopic";
  const [title, action, fields] = dialogs[subtopic ? "post" : mode];
  $("dialog-title").textContent = subtopic ? "Obre un subtema" : title;
  $("submit").textContent = subtopic ? "Publica el subtema" : action;
  $("fields").innerHTML = fields;
  $("form-error").textContent = "";
  $("cancel").textContent = mode === "share" ? "Tanca" : "Cancel·la";
  if (mode === "share") $("class-code").textContent = formatCode(room.id);
  if (subtopic) {
    const context = document.createElement("p");
    context.className = "branch-context";
    context.textContent = "Dins de «" + selected().title + "»";
    $("fields").prepend(context);
    $("post-tag").value = selected().tag;
  }
  if (subtopic || mode === "topic" || mode === "post")
    $("known-tags").innerHTML = [...$("tag").options]
      .slice(1)
      .map((o) => "<option>" + escape(o.value) + "</option>")
      .join("");
  $("modal").showModal();
  ($("fields").querySelector("input") || $("submit")).focus();
}
function field(id) {
  const input = $(id);
  if (!input.value.trim() && input.required) {
    input.setCustomValidity("Escriu-hi algun text.");
    input.reportValidity();
    throw new Error("invalid");
  }
  return input.value.trim();
}
$("dialog-form").onsubmit = async (e) => {
  e.preventDefault();
  const button = $("submit");
  if (button.disabled) return;
  button.disabled = true;
  $("form-error").textContent = "";
  try {
    if (mode === "create" || mode === "join") {
      let code;
      if (mode === "create") code = await api.openClass(field("class-name"));
      else {
        const typed = field("code").toUpperCase().replace(/[\s-]/g, "");
        if (!/^[A-Z2-9]{16}$/.test(typed)) {
          $("form-error").textContent =
            "El codi té 16 lletres i xifres. Revisa’l i torna-ho a provar.";
          return;
        }
        code = await api.joinClass(typed);
      }
      const found = rooms.find((r) => r.id === code);
      if (found) selectRoom(found);
      else preferred = code;
      notify(
        mode === "create"
          ? "Classe oberta. Trobaràs el codi a «Codi d’entrada»."
          : "Ja ets dins de la classe.",
      );
    } else if (mode === "share") {
      try {
        await navigator.clipboard.writeText(formatCode(room.id));
      } catch {
        $("form-error").textContent =
          "Selecciona el codi i copia’l manualment.";
        return;
      }
      notify("Codi copiat.");
    } else {
      const subtopic = mode === "subtopic";
      const topic = mode === "topic";
      const parentId = subtopic ? active : null;
      const roomId = room.id;
      const ref = await api.post(roomId, {
        ...(topic ? { kind: "topic" } : {}),
        ...(subtopic ? { parentId } : {}),
        title: field("title"),
        body: field("body"),
        tag: field("post-tag"),
        target: topic ? "peers" : new FormData(e.target).get("target"),
      });
      if (room?.id === roomId) {
        if (!subtopic) {
          filter = "all";
          $("search").value = "";
          $("tag").value = "";
          drawList();
        }
        if ((topic || subtopic || active) && threadsById.has(ref.id))
          openThread(ref.id);
        else if (mode === "post" && active) board();
        notify(
          topic
            ? "Tema publicat."
            : subtopic
              ? "Subtema publicat."
              : "Dubte publicat.",
        );
      }
    }
    $("modal").close();
    if (["post", "topic", "subtopic"].includes(mode) && active)
      $("back").focus();
  } catch (err) {
    if (err.message !== "invalid") $("form-error").textContent = message(err);
  } finally {
    button.disabled = false;
  }
};
$("modal").addEventListener("cancel", (e) => {
  if ($("submit").disabled) e.preventDefault();
});
$("close").onclick = $("cancel").onclick = () => {
  if (!$("submit").disabled) $("modal").close();
};
document.addEventListener("input", (e) => {
  if (e.target.setCustomValidity) e.target.setCustomValidity("");
});
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.answerTarget) {
    focusAnswer(b.dataset.answerTarget);
    return;
  }
  if (b.dataset.teacherReply) {
    if (active === b.dataset.teacherReply) {
      jumpToTeacher = true;
      focusTeacherReply();
    } else openThread(b.dataset.teacherReply, true);
    return;
  }
  if (b.dataset.alert) {
    const target = rooms.find(
      (r) => r.id === b.dataset.class && r.owner === user?.uid,
    );
    if (target) goToAlert(target, b.dataset.alert);
    return;
  }
  if (b.dataset.form) openForm(b.dataset.form);
  if (b.dataset.room) selectRoom(rooms.find((r) => r.id === b.dataset.room));
  if (b.dataset.thread) openThread(b.dataset.thread);
  if (b.dataset.filter) {
    const shortcut = $("class-shortcuts").contains(b);
    if (shortcut) {
      if (active) board();
      $("search").value = "";
      $("tag").value = "";
    }
    filter = b.dataset.filter;
    drawList();
    if (shortcut) {
      $("results").focus({ preventScroll: true });
      $("results").scrollIntoView({ block: "start" });
    }
  }
  if (b.dataset.profile) perform(b, () => api.sample(b.dataset.profile));
  if (b.dataset.accept)
    perform(b, () => api.accept(room.id, active, b.dataset.accept));
});
$("search").oninput = $("tag").onchange = drawList;
$("back").onclick = () => {
  const id = active;
  board();
  const row = $("threads").querySelector(
    '[data-thread="' + CSS.escape(id) + '"]',
  );
  (row ?? $("search")).focus();
};
$("jump-subtopics").onclick = () => {
  $("children-title").focus();
  $("children-title").scrollIntoView({ block: "start" });
};
$("give-hint").onclick = () => {
  $("reply-body").focus();
  $("reply-body").scrollIntoView({ block: "center" });
};
$("class-switch").onclick = () => {
  const control = $("class-switch");
  control.setAttribute(
    "aria-expanded",
    String(control.getAttribute("aria-expanded") !== "true"),
  );
};
$("share").onclick = () => openForm("share");
$("google").onclick = (e) => perform(e.currentTarget, api.login);
$("leave").onclick = (e) =>
  perform(e.currentTarget, async () => {
    await push.beforeLogout();
    await api.logout();
  });
$("vote").onclick = (e) =>
  perform(e.currentTarget, () => api.vote(room.id, active, voted));
$("escalate").onclick = (e) =>
  perform(e.currentTarget, () => api.escalate(room.id, active));
$("reply-form").onsubmit = (e) => {
  e.preventDefault();
  const id = active,
    button = e.target.querySelector("button");
  if (button.disabled) return;
  const body = $("reply-body").value.trim();
  if (!body) {
    $("reply-body").setCustomValidity("Escriu una resposta.");
    $("reply-body").reportValidity();
    return;
  }
  perform(button, async () => {
    await api.reply(room.id, id, body);
    if (active === id && $("reply-body").value.trim() === body)
      $("reply-body").value = "";
  });
};
show("google", !api.demo);
show("samples", api.demo);
api.onUser(async (next) => {
  offClasses();
  offThreads();
  stopDetail();
  rooms = [];
  room = null;
  preferred = "";
  if ($("modal").open) $("modal").close();
  if (user?.uid !== next?.uid) sidebarExpanded = true;
  user = next;
  routeVersion++;
  syncInbox([]);
  push.reset();
  $("teacher-inbox").open = false;
  $("google").disabled = false;
  notify("");
  show("welcome", !user);
  show("session", !!user);
  show("workspace", !!user);
  if (!user) return;
  show("open-room", false);
  selectRoom(null);
  $("no-room-copy").textContent = "Carregant els espais…";
  $("person").textContent = user.displayName || "Participant";
  try {
    const teacher = await api.isTeacher(next);
    if (user !== next) return;
    show("open-room", teacher);
    offClasses = api.watchClasses(
      next,
      (data) => {
        rooms = data;
        syncInbox(rooms.filter((r) => r.owner === next.uid));
        const nextRoom =
          rooms.find((r) => r.id === preferred) ||
          rooms.find((r) => r.id === room?.id) ||
          rooms[0];
        if (nextRoom?.id === preferred) preferred = "";
        if (nextRoom?.id !== room?.id) selectRoom(nextRoom);
        else drawRooms();
        followPush();
        $("no-room-copy").textContent = teacher
          ? "Obre una classe i comparteix el codi amb els teus alumnes."
          : "Introdueix el codi que t’ha donat el professor per entrar a la teva classe.";
      },
      (e) => {
        $("no-room-copy").textContent = message(e);
        fail(e);
      },
    );
  } catch (e) {
    if (user === next) {
      $("no-room-copy").textContent = message(e);
      fail(e);
    }
  }
});
