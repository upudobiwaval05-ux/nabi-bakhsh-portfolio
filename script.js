const STORAGE = {
  profile: "nabi-portfolio-profile-v1",
  gallery: "nabi-portfolio-gallery-v1",
  links: "nabi-portfolio-links-v1",
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const toast = $("#toast");
let toastTimer;

function notify(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2800);
}

function readStored(key, fallback) {
  try {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : fallback;
  } catch (error) {
    console.error(`Could not read saved portfolio data (${key}).`, error);
    return fallback;
  }
}

function saveStored(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error(`Could not save portfolio data (${key}).`, error);
    notify("This image could not be saved. Try a smaller file.");
    return false;
  }
}

function imageToDataUrl(file, maxEdge = 1500) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      reject(new Error("Choose a valid image file."));
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      reject(new Error("Choose an image smaller than 12 MB."));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("The image could not be read."));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("The image could not be opened."));
      image.onload = () => {
        const ratio = Math.min(1, maxEdge / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(image.width * ratio);
        canvas.height = Math.round(image.height * ratio);
        const context = canvas.getContext("2d");
        if (!context) {
          reject(new Error("Image processing is unavailable in this browser."));
          return;
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function applyProfile(dataUrl) {
  $("#profile-image").src = dataUrl;
  $("#profile-image").classList.remove("hidden");
  $("#profile-placeholder").classList.add("hidden");
}

const savedProfile = readStored(STORAGE.profile, null);
if (savedProfile) applyProfile(savedProfile);

const menuToggle = $(".menu-toggle");
menuToggle.addEventListener("click", () => {
  const open = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!open));
  $(".main-nav").classList.toggle("open", !open);
});
$$(".main-nav a").forEach((link) => link.addEventListener("click", () => {
  $(".main-nav").classList.remove("open");
  menuToggle.setAttribute("aria-expanded", "false");
}));

let activeModal = null;
let currentProjectId = null;
function openModal(id) {
  if (id === "link-modal") currentProjectId = null;
  activeModal = document.getElementById(id);
  activeModal.hidden = false;
  document.body.style.overflow = "hidden";
  $(".modal-close", activeModal).focus();
}
function closeModal() {
  if (!activeModal) return;
  activeModal.hidden = true;
  activeModal = null;
  document.body.style.overflow = "";
}
$$("[data-open]").forEach((button) => button.addEventListener("click", () => openModal(button.dataset.open)));
$$(".modal-close, .modal-cancel").forEach((button) => button.addEventListener("click", closeModal));
$$(".modal-backdrop").forEach((backdrop) => backdrop.addEventListener("click", (event) => {
  if (event.target === backdrop) closeModal();
}));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeModal();
    closeLightbox();
  }
});

$("#profile-file").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const dataUrl = await imageToDataUrl(file, 1200);
    if (saveStored(STORAGE.profile, dataUrl)) {
      applyProfile(dataUrl);
      closeModal();
      notify("Your profile photo is saved on this device.");
    }
  } catch (error) {
    notify(error.message);
  } finally {
    event.target.value = "";
  }
});

function renderCustomLinks() {
  const links = readStored(STORAGE.links, []);
  $("#custom-links").replaceChildren(...links.map((link) => {
    const anchor = document.createElement("a");
    anchor.className = "custom-link-card";
    anchor.href = link.url;
    anchor.target = "_blank";
    anchor.rel = "noreferrer";
    anchor.innerHTML = `<strong></strong><span>↗</span>`;
    $("strong", anchor).textContent = link.name;
    return anchor;
  }));
}
renderCustomLinks();

function renderProjectUrls() {
  const urls = readStored("nabi-portfolio-project-urls-v1", {});
  $$("[data-project-link]").forEach((button) => {
    button.textContent = urls[button.dataset.projectLink] ? "View live demo ↗" : "Add demo URL ↗";
  });
}
renderProjectUrls();

$("#save-link").addEventListener("click", () => {
  const name = $("#link-name").value.trim();
  let url;
  try {
    url = new URL($("#link-url").value.trim());
  } catch {
    notify("Enter a valid website URL, including https://.");
    return;
  }
  if (!name || !["http:", "https:"].includes(url.protocol)) {
    notify("Add a name and a valid http or https URL.");
    return;
  }
  if (currentProjectId) {
    const urls = readStored("nabi-portfolio-project-urls-v1", {});
    urls[currentProjectId] = url.href;
    if (saveStored("nabi-portfolio-project-urls-v1", urls)) {
      renderProjectUrls();
      currentProjectId = null;
      $("#link-name").value = "";
      $("#link-url").value = "";
      closeModal();
      notify("Project demo URL saved on this device.");
    }
    return;
  }
  const links = readStored(STORAGE.links, []);
  links.push({ name, url: url.href });
  if (saveStored(STORAGE.links, links)) {
    renderCustomLinks();
    $("#link-name").value = "";
    $("#link-url").value = "";
    closeModal();
    notify("Website link added to your showcase.");
  }
});

const projectLinkKeys = ["promptcraft", "cricpulse", "portfolio"];
$$("[data-project-link]").forEach((button) => button.addEventListener("click", () => {
  const urls = readStored("nabi-portfolio-project-urls-v1", {});
  const projectId = button.dataset.projectLink;
  if (urls[projectId]) {
    window.open(urls[projectId], "_blank", "noopener,noreferrer");
  } else {
    $("#link-name").value = button.closest(".project-card").querySelector(".project-details h3").textContent;
    openModal("link-modal");
    currentProjectId = projectId;
    notify("Add the live demo URL below to make this project link active.");
  }
}));

$$(".filter-tab").forEach((button) => button.addEventListener("click", () => {
  $$(".filter-tab").forEach((tab) => tab.classList.toggle("active", tab === button));
  const filter = button.dataset.filter;
  $$(".gallery-tile").forEach((tile) => {
    tile.hidden = filter !== "all" && tile.dataset.category !== filter;
  });
}));

const galleryFile = $("#gallery-file");
galleryFile.addEventListener("change", () => {
  $("#save-gallery-photo").disabled = !galleryFile.files.length;
});

function renderGalleryUploads() {
  const saved = readStored(STORAGE.gallery, []);
  const grid = $("#gallery-grid");
  $$(".gallery-uploaded", grid).forEach((tile) => tile.remove());
  saved.forEach((photo) => {
    const button = document.createElement("button");
    button.className = "gallery-tile gallery-uploaded";
    button.dataset.category = photo.category;
    button.dataset.caption = photo.caption;
    button.innerHTML = `<span class="tile-art"><img alt="" /></span><span class="tile-caption"><span></span><b></b></span>`;
    $("img", button).src = photo.src;
    $("img", button).style.cssText = "width:100%;height:100%;object-fit:cover";
    $(".tile-caption span", button).textContent = {
      campus: "University & campus", events: "Events & travel", work: "Work & setup",
    }[photo.category];
    $(".tile-caption b", button).textContent = `${photo.caption || "A moment worth remembering"} ↗`;
    grid.append(button);
    button.addEventListener("click", () => showLightbox(photo.src, photo.caption));
  });
  const count = String(6 + saved.length).padStart(2, "0");
  const allCount = $('.filter-tab[data-filter="all"] span');
  if (allCount) allCount.textContent = count;
}
renderGalleryUploads();

$("#save-gallery-photo").addEventListener("click", async () => {
  const file = galleryFile.files[0];
  if (!file) return;
  try {
    const src = await imageToDataUrl(file);
    const photos = readStored(STORAGE.gallery, []);
    photos.push({
      id: `${Date.now()}`,
      src,
      caption: $("#gallery-caption-input").value.trim(),
      category: $("#gallery-category-input").value,
    });
    if (saveStored(STORAGE.gallery, photos)) {
      renderGalleryUploads();
      closeModal();
      galleryFile.value = "";
      $("#gallery-caption-input").value = "";
      $("#save-gallery-photo").disabled = true;
      notify("Your photo is now in the public gallery on this device.");
    }
  } catch (error) {
    notify(error.message);
  }
});

let lightbox = $("#lightbox");
function showLightbox(src, caption) {
  $("#lightbox-image").src = src;
  $("#lightbox-caption").textContent = caption || "";
  lightbox.hidden = false;
  document.body.style.overflow = "hidden";
}
function closeLightbox() {
  if (lightbox.hidden) return;
  lightbox.hidden = true;
  $("#lightbox-image").src = "";
  document.body.style.overflow = "";
}
$$(".gallery-tile:not(.gallery-uploaded)").forEach((tile) => tile.addEventListener("click", () => {
  const art = $(".tile-art", tile);
  const background = getComputedStyle(art).backgroundImage;
  const match = background.match(/url\(["']?(.*?)["']?\)/);
  if (match) showLightbox(match[1], tile.dataset.caption);
  else {
    const captions = {
      campus: ["#225676", "#ba6e91"],
      events: ["#43386c", "#e5a171"],
      work: ["#192b52", "#76568c"],
    };
    const [start, end] = captions[tile.dataset.category] || captions.campus;
    const caption = tile.dataset.caption.replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;",
    })[character]);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${start}"/><stop offset="1" stop-color="${end}"/></linearGradient></defs><rect width="1200" height="800" fill="url(#bg)"/><circle cx="940" cy="200" r="170" fill="#ffffff" opacity=".13"/><path d="M0 680 Q340 480 660 680 T1300 630 V800 H0Z" fill="#07132e" opacity=".3"/><text x="90" y="360" fill="#ffffff" font-family="sans-serif" font-size="70" font-weight="700">${caption}</text><text x="94" y="425" fill="#ffffff" opacity=".7" font-family="sans-serif" font-size="24" letter-spacing="7">${tile.dataset.category.toUpperCase()} · NABI BAKHSH</text></svg>`;
    showLightbox(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, tile.dataset.caption);
  }
}));
lightbox.addEventListener("click", (event) => {
  if (event.target === lightbox || event.target === $(".lightbox-close", lightbox)) closeLightbox();
});

$("#copy-email").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText("nbgulwani056@gmail.com");
    notify("Email address copied to clipboard.");
  } catch (error) {
    console.error("Could not copy email address.", error);
    notify("Copy isn't available here. Email: nbgulwani056@gmail.com");
  }
});

$("#contact-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const formData = new FormData(event.currentTarget);
  const name = formData.get("name").toString().trim();
  const email = formData.get("email").toString().trim();
  const message = formData.get("message").toString().trim();
  const subject = encodeURIComponent(`Portfolio inquiry from ${name}`);
  const body = encodeURIComponent(`${message}\n\nFrom: ${name}\nEmail: ${email}`);
  window.location.href = `mailto:nbgulwani056@gmail.com?subject=${subject}&body=${body}`;
  notify("Your email app is ready with the message.");
  event.currentTarget.reset();
});
