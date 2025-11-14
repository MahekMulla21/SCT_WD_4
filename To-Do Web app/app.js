// Simple client-only to-do app using localStorage
const STORAGE_KEY = "todoApp:v1";

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

const COLORS = [
  "#F472B6",
  "#60A5FA",
  "#34D399",
  "#F59E0B",
  "#A78BFA",
  "#F97316",
  "#F87171",
  "#60C1A7",
];
function pickColor() {
  return COLORS[Math.floor(Math.random() * COLORS.length)];
}

let state = {
  lists: [],
  activeListId: null,
  appTitle: "BusyBee",
  logoColor: COLORS[0],
};

// --- Persistence ---
function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) state = JSON.parse(raw);
  } catch (e) {
    console.error("load error", e);
  }
  if (!state.lists || state.lists.length === 0) {
    const defaultList = {
      id: uid(),
      name: "Personal",
      color: pickColor(),
      tasks: [],
    };
    state.lists = [defaultList];
    state.activeListId = defaultList.id;
    save();
  }
  // ensure appTitle exists
  if (!state.appTitle) state.appTitle = "BusyBee";
  if (!state.logoColor) state.logoColor = COLORS[0];
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// --- DOM refs ---
const listsEl = document.getElementById("lists");
const tasksEl = document.getElementById("tasks");
const listTitleEl = document.getElementById("list-title");
const addListBtn = document.getElementById("add-list-btn");
const addTaskBtn = document.getElementById("add-task-btn");

// Modal
const modal = document.getElementById("modal");
const modalTitle = document.getElementById("modal-title");
const taskForm = document.getElementById("task-form");
const taskTitle = document.getElementById("task-title");
const taskNotes = document.getElementById("task-notes");
const taskDue = document.getElementById("task-due");
const cancelBtn = document.getElementById("cancel-btn");

let editing = { listId: null, taskId: null };

// --- Helpers ---
function findList(id) {
  return state.lists.find((l) => l.id === id);
}
function activeList() {
  return findList(state.activeListId);
}

// --- Rendering ---
function renderLists() {
  listsEl.innerHTML = "";
  state.lists.forEach((list) => {
    const el = document.createElement("div");
    el.className = "list" + (list.id === state.activeListId ? " active" : "");
    el.innerHTML = `
      <div class="label">
        <div class="swatch" style="background:${list.color}" data-id="${
      list.id
    }" title="Change color"></div>
        <div class="name">${escapeHtml(list.name)}</div>
      </div>
      <div class="list-controls">
        <button class="btn small" title="Rename" data-action="rename" data-id="${
          list.id
        }">✏️</button>
        <button class="btn small danger" title="Delete" data-action="delete" data-id="${
          list.id
        }">🗑️</button>
      </div>`;

    el.addEventListener("click", (e) => {
      if (e.target.closest(".list-controls")) return;
      state.activeListId = list.id;
      save();
      render();
    });

    // allow clicking swatch to change color
    const sw = el.querySelector(".swatch");
    if (sw)
      sw.addEventListener("click", (ev) => {
        ev.stopPropagation();
        list.color = pickColor();
        save();
        renderLists();
      });

    listsEl.appendChild(el);
  });
}

function renderTasks() {
  const list = activeList();
  if (!list) return;
  listTitleEl.textContent = list.name;
  tasksEl.innerHTML = "";
  if (list.tasks.length === 0) {
    tasksEl.innerHTML = '<p class="muted">No tasks yet — add one.</p>';
    return;
  }

  list.tasks.forEach((task) => {
    const el = document.createElement("div");
    el.className = "task" + (task.completed ? " completed" : "");
    const due = task.due
      ? `<div class="meta">Due: ${formatDate(task.due)}</div>`
      : "";
    el.innerHTML = `<div class="left">
        <input type="checkbox" data-id="${task.id}" ${
      task.completed ? "checked" : ""
    } />
        <div>
          <div class="title">${escapeHtml(task.title)}</div>
          <div class="meta">${escapeHtml(task.notes || "")}</div>
          ${due}
        </div>
      </div>
      <div class="right">
        <button class="btn small edit" data-action="edit" data-id="${
          task.id
        }">Edit</button>
        <button class="btn small danger" data-action="delete" data-id="${
          task.id
        }">Delete</button>
      </div>`;

    // checkbox
    el.querySelector("input[type=checkbox]").addEventListener("change", (e) => {
      task.completed = e.target.checked;
      save();
      renderTasks();
    });
    // buttons
    el.querySelector('[data-action="edit"]').addEventListener("click", (e) => {
      e.stopPropagation();
      openEditTask(list.id, task.id);
    });
    el.querySelector('[data-action="delete"]').addEventListener(
      "click",
      (e) => {
        e.stopPropagation();
        deleteTask(list.id, task.id);
      }
    );
    tasksEl.appendChild(el);
  });
}

function render() {
  renderLists();
  renderTasks();
  attachListControls();
  // render app title
  const titleEl = document.getElementById("app-title");
  if (titleEl) titleEl.textContent = state.appTitle;
  const mark = document.getElementById("logo-mark");
  if (mark) mark.style.background = state.logoColor;
}

// --- Actions ---
function addList() {
  const name = prompt("List name");
  if (!name) return;
  const list = { id: uid(), name: name.trim(), tasks: [] };
  state.lists.push(list);
  state.activeListId = list.id;
  save();
  render();
}

function attachListControls() {
  // rename/delete
  listsEl.querySelectorAll("[data-action]").forEach((btn) => {
    btn.onclick = (e) => {
      e.stopPropagation();
      const id = btn.dataset.id;
      const action = btn.dataset.action;
      if (action === "rename") {
        const name = prompt("New list name", findList(id).name);
        if (name) {
          findList(id).name = name.trim();
          save();
          render();
        }
      } else if (action === "delete") {
        if (!confirm("Delete list and its tasks?")) return;
        state.lists = state.lists.filter((l) => l.id !== id);
        if (state.activeListId === id)
          state.activeListId = state.lists[0]?.id || null;
        save();
        render();
      }
    };
  });
}

function openAddTask() {
  editing = { listId: state.activeListId, taskId: null };
  modalTitle.textContent = "Add Task";
  taskForm.reset();
  taskDue.value = "";
  showModal();
}

function openEditTask(listId, taskId) {
  const list = findList(listId);
  const task = list.tasks.find((t) => t.id === taskId);
  if (!task) return;
  editing = { listId, taskId };
  modalTitle.textContent = "Edit Task";
  taskTitle.value = task.title;
  taskNotes.value = task.notes || "";
  taskDue.value = task.due ? toInputDate(task.due) : "";
  showModal();
}

function showModal() {
  modal.classList.remove("hidden");
  taskTitle.focus();
}
function hideModal() {
  modal.classList.add("hidden");
  editing = { listId: null, taskId: null };
}

function deleteTask(listId, taskId) {
  const list = findList(listId);
  list.tasks = list.tasks.filter((t) => t.id !== taskId);
  save();
  renderTasks();
}

taskForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const list = findList(editing.listId);
  if (!list) return;
  const data = {
    title: taskTitle.value.trim(),
    notes: taskNotes.value.trim(),
    due: taskDue.value ? new Date(taskDue.value).toISOString() : null,
  };
  if (!data.title) {
    alert("Title is required");
    return;
  }
  if (!editing.taskId) {
    list.tasks.push({
      id: uid(),
      title: data.title,
      notes: data.notes,
      due: data.due,
      completed: false,
    });
  } else {
    const t = list.tasks.find((x) => x.id === editing.taskId);
    t.title = data.title;
    t.notes = data.notes;
    t.due = data.due;
  }
  save();
  hideModal();
  render();
});

cancelBtn.addEventListener("click", () => {
  hideModal();
});
modal.addEventListener("click", (e) => {
  if (e.target === modal) hideModal();
});

// --- Utilities ---
function escapeHtml(str) {
  if (!str) return "";
  return String(str).replace(
    /[&<>"']/g,
    (s) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[
        s
      ])
  );
}

function formatDate(iso) {
  try {
    const d = new Date(iso);
    return d.toLocaleString();
  } catch (e) {
    return iso;
  }
}

function toInputDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const tzOffset = d.getTimezoneOffset() * 60000;
  const local = new Date(d - tzOffset);
  return local.toISOString().slice(0, 16);
}

// --- Init ---
load();
render();

// Wire buttons
addListBtn.addEventListener("click", addList);
addTaskBtn.addEventListener("click", openAddTask);

// allow renaming the app title by clicking the logo
const appLogo = document.getElementById("app-logo");
if (appLogo) {
  appLogo.addEventListener("click", () => {
    const newName = prompt("App name", state.appTitle || "TaskBloom");
    if (newName && newName.trim()) {
      state.appTitle = newName.trim();
      save();
      const titleEl = document.getElementById("app-title");
      if (titleEl) titleEl.textContent = state.appTitle;
    }
  });
}

// clicking the logo mark cycles its color
const logoMark = document.getElementById("logo-mark");
if (logoMark) {
  logoMark.addEventListener("click", (e) => {
    e.stopPropagation();
    state.logoColor = pickColor();
    save();
    logoMark.style.background = state.logoColor;
  });
}
