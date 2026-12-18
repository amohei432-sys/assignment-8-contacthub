(function () {
  var KEY = "contacthub_contacts";
  var COLORS = ["#6366f1", "#ef4444", "#10b981", "#f59e0b", "#3b82f6", "#8b5cf6", "#ec4899", "#14b8a6"];
  var $ = (id) => document.getElementById(id);
  var f = { name: $("fullName"), phone: $("phoneNumber"), email: $("emailAddress"), address: $("address"), group: $("group"), notes: $("notes"), fav: $("isFavorite"), emg: $("isEmergency") };
  var modalEl = $("addContactModal");
  var preview = document.querySelector(".contact-photo-preview");
  var noPhoto = preview.innerHTML;
  var contacts = [], editingId = null, photo = "";

  try {
    var data = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(data)) contacts = data;
  } catch (e) {}

  document.head.insertAdjacentHTML("beforeend", "<style>a.contact-action,a.sidebar-call-btn{display:inline-flex;align-items:center;justify-content:center;text-decoration:none}.contact-photo-preview img,.contact-avatar img,.sidebar-contact-avatar img{width:100%;height:100%;object-fit:cover;border-radius:50%}</style>");

  /* ---------- Helpers ---------- */
  var esc = (s) => String(s || "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  var phoneOf = (v) => v.replace(/[\s\-()]/g, "").replace(/^(\+2|002)/, "");
  var modal = () => bootstrap.Modal.getOrCreateInstance(modalEl);
  var toast = (icon, title) => Swal.fire({ toast: true, position: "top-end", icon: icon, title: title, showConfirmButton: false, timer: 2000 });
  var color = (n) => {
    var h = 0;
    for (var ch of n) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return COLORS[h % COLORS.length];
  };
  var save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(contacts)); return true; }
    catch (e) { toast("error", "Storage is full"); return false; }
  };

  /* ---------- Validation ---------- */
  var checks = [
    [f.name, (v) => !v.trim() ? "Full name is required." : /^\p{L}[\p{L}\s.'-]{1,49}$/u.test(v.trim()) ? "" : "Name must be 2–50 characters, letters only."],
    [f.phone, (v) => {
      v = phoneOf(v.trim());
      return !v ? "Phone number is required."
        : !/^01[0125]\d{8}$/.test(v) ? "Enter a valid Egyptian mobile number (e.g., 01012345678)."
        : contacts.some((c) => c.id !== editingId && c.phone === v) ? "This phone number already exists." : "";
    }],
    [f.email, (v) => {
      v = v.trim().toLowerCase();
      return !v ? ""
        : !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(v) ? "Enter a valid email address."
        : contacts.some((c) => c.id !== editingId && (c.email || "").toLowerCase() === v) ? "This email already exists." : "";
    }],
  ];

  function mark(input, check) {
    var msg = check(input.value), fb = input.nextElementSibling;
    if (!fb || !fb.classList.contains("invalid-feedback")) {
      fb = document.createElement("div");
      fb.className = "invalid-feedback";
      input.after(fb);
    }
    fb.textContent = msg;
    input.classList.toggle("is-invalid", !!msg);
    input.classList.toggle("is-valid", !msg && !!input.value.trim());
    return !msg;
  }

  function validate() {
    var i = checks.map((c) => mark(c[0], c[1])).indexOf(false);
    if (i > -1) checks[i][0].focus();
    return i < 0;
  }

  checks.forEach((c) => {
    c[0].onblur = () => mark(c[0], c[1]);
    c[0].oninput = () => /is-(in)?valid/.test(c[0].className) && mark(c[0], c[1]);
  });

  /* ---------- Photo ---------- */
  var showPhoto = () => (preview.innerHTML = photo ? '<img src="' + photo + '">' : noPhoto);

  $("photoInput").onchange = function () {
    var file = this.files[0], reader = new FileReader();
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast("error", "Please choose an image file.");
    reader.onload = () => {
      var img = new Image();
      img.onload = () => {
        var k = Math.min(1, 256 / Math.max(img.width, img.height));
        var cv = document.createElement("canvas"), cx = cv.getContext("2d");
        cv.width = img.width * k;
        cv.height = img.height * k;
        cx.fillStyle = "#fff";
        cx.fillRect(0, 0, cv.width, cv.height);
        cx.drawImage(img, 0, 0, cv.width, cv.height);
        photo = cv.toDataURL("image/jpeg", 0.8);
        showPhoto();
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  /* ---------- Rendering ---------- */
  var avatar = (c, cls) =>
    `<div class="${cls}" style="background:${color(c.name)};color:#fff">${c.photo ? `<img src="${esc(c.photo)}">` : esc(c.name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase())}</div>`;

  var side = (c, cls) =>
    `<div class="sidebar-contact-card">${avatar(c, "sidebar-contact-avatar")}<div class="sidebar-contact-info"><h5>${esc(c.name)}</h5><p>${esc(c.phone)}</p></div><a class="sidebar-call-btn ${cls}" href="tel:${esc(c.phone)}" title="Call"><i class="fas fa-phone"></i></a></div>`;

  var btn = (a, id, title, icon, on) =>
    `<button type="button" class="contact-action ${a}${on ? " active" : ""}" data-a="${a}" data-id="${id}" title="${title}"><i class="${a == "edit" || a == "delete" || on ? "fas" : "far"} fa-${icon}"></i></button>`;

  var card = (c) => `<div class="col-md-6"><div class="contact-card">
    <div class="contact-header">${avatar(c, "contact-avatar" + (c.favorite ? " favorite" : "") + (c.emergency ? " emergency" : ""))}<div class="contact-info"><h4>${esc(c.name)}</h4></div></div>
    <div class="contact-details">
      <div class="contact-detail phone"><i class="fas fa-phone"></i><span>${esc(c.phone)}</span></div>
      ${c.email ? `<div class="contact-detail email"><i class="fas fa-envelope"></i><span>${esc(c.email)}</span></div>` : ""}
      ${c.address ? `<div class="contact-detail address"><i class="fas fa-map-marker-alt"></i><span>${esc(c.address)}</span></div>` : ""}
    </div>
    <div class="contact-tags">${c.group ? `<span class="tag ${esc(c.group)}">${esc(c.group[0].toUpperCase() + c.group.slice(1))}</span>` : ""}${c.emergency ? '<span class="tag emergency"><i class="fas fa-heartbeat"></i> Emergency</span>' : ""}</div>
    <div class="contact-actions">
      <a class="contact-action call" href="tel:${esc(c.phone)}" title="Call"><i class="fas fa-phone"></i></a>
      <a class="contact-action email" ${c.email ? `href="mailto:${esc(c.email)}"` : 'style="opacity:.4;pointer-events:none"'} title="Email"><i class="fas fa-envelope"></i></a>
      ${btn("favorite", c.id, "Favorite", "star", c.favorite)}${btn("emergency", c.id, "Emergency", "heart", c.emergency)}${btn("edit", c.id, "Edit", "edit")}${btn("delete", c.id, "Delete", "trash")}
    </div></div></div>`;

  function render() {
    var q = $("searchInput").value.trim().toLowerCase(), p = q.replace(/[\s\-()]/g, "");
    var list = contacts.filter((c) => c.name.toLowerCase().includes(q) || (p && c.phone.includes(p)) || (c.email || "").toLowerCase().includes(q));
    var fav = contacts.filter((c) => c.favorite), emg = contacts.filter((c) => c.emergency);
    var empty = (t) => '<p class="text-muted small text-center my-3">' + t + "</p>";

    $("rowData").innerHTML = list.length ? list.map(card).join("")
      : '<div class="col-12"><p class="alert alert-' + (contacts.length ? 'danger">No contacts found' : 'info">No contacts yet. Click "Add Contact" to get started.') + "</p></div>";
    $("favoritesList").innerHTML = fav.map((c) => side(c, "favorites-call")).join("") || empty("No favorites yet");
    $("emergencyList").innerHTML = emg.map((c) => side(c, "emergency-call")).join("") || empty("No emergency contacts yet");
    $("totalContacts").textContent = $("contactsCount").textContent = contacts.length;
    $("favoritesCount").textContent = fav.length;
    $("emergencyCount").textContent = emg.length;
  }

  /* ---------- Modal (Add / Edit) ---------- */
  modalEl.addEventListener("show.bs.modal", () => {
    $("addContactModalLabel").textContent = editingId ? "Edit Contact" : "Add New Contact";
    $("saveContactBtn").classList.toggle("d-none", !!editingId);
    $("updateContactBtn").classList.toggle("d-none", !editingId);
  });

  modalEl.addEventListener("hidden.bs.modal", () => {
    $("contactForm").reset();
    checks.forEach((c) => c[0].classList.remove("is-valid", "is-invalid"));
    photo = "";
    editingId = null;
    showPhoto();
  });

  function edit(c) {
    editingId = c.id;
    ["name", "phone", "email", "address", "group", "notes"].forEach((k) => (f[k].value = c[k] || ""));
    f.fav.checked = !!c.favorite;
    f.emg.checked = !!c.emergency;
    photo = c.photo || "";
    showPhoto();
    modal().show();
  }

  function submit() {
    if (!validate()) return;
    var old = contacts, msg = editingId ? "updated" : "added";
    var d = {
      name: f.name.value.trim().replace(/\s+/g, " "), phone: phoneOf(f.phone.value.trim()), email: f.email.value.trim(),
      address: f.address.value.trim(), group: f.group.value, notes: f.notes.value.trim(),
      photo: photo, favorite: f.fav.checked, emergency: f.emg.checked,
    };
    contacts = editingId
      ? contacts.map((c) => (c.id === editingId ? Object.assign({}, c, d) : c))
      : [Object.assign({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7) }, d)].concat(contacts);
    if (!save()) { contacts = old; return; }
    modal().hide();
    render();
    toast("success", "Contact " + msg + " successfully");
  }

  /* ---------- Events ---------- */
  $("saveContactBtn").onclick = $("updateContactBtn").onclick = submit;
  $("contactForm").onsubmit = (e) => { e.preventDefault(); submit(); };
  $("searchInput").oninput = render;

  $("rowData").onclick = (e) => {
    var b = e.target.closest("[data-a]");
    if (!b) return;
    var a = b.dataset.a, c = contacts.find((x) => x.id === b.dataset.id);
    if (a == "edit") return edit(c);
    if (a == "delete") {
      return Swal.fire({ title: "Delete contact?", text: c.name + " will be removed permanently.", icon: "warning", showCancelButton: true, confirmButtonColor: "#ef4444", confirmButtonText: "Yes, delete" }).then((r) => {
        if (!r.isConfirmed) return;
        contacts = contacts.filter((x) => x !== c);
        save();
        render();
        toast("success", "Contact deleted");
      });
    }
    c[a] = !c[a]; // "favorite" or "emergency"
    save();
    render();
  };

  render();
})();
