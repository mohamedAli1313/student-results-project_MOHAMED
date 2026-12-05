"use strict";

const STORAGE_KEY = "student-results-v1";

class Student {
  #grades;
  #attendance;

  constructor(name, grades, attendance, id = makeId()) {
    this.id = id;
    this.name = String(name ?? "").trim().replace(/\s+/g, " ");
    if (this.name.length < 2 || this.name.length > 80) throw new Error("اكتب اسماً من حرفين إلى 80 حرفاً.");
    this.grades = grades;
    this.attendance = attendance;
  }
  get grades() { return [...this.#grades]; }
  set grades(values) {
    if (!Array.isArray(values) || values.length !== 3) throw new Error("أدخل درجات المواد الثلاث.");
    this.#grades = values.map((value, index) => parseScore(value, `درجة المادة ${index + 1}`));
  }
  get attendance() { return this.#attendance; }
  set attendance(value) { this.#attendance = parseScore(value, "نسبة الحضور"); }
  get average() { return this.grades.reduce((sum, grade) => sum + grade, 0) / this.grades.length; }
  toJSON() { return { id: this.id, name: this.name, grades: this.grades, attendance: this.attendance }; }
}

function makeId() { return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`; }
function parseScore(value, label) {
  if (value === "" || value === null || value === undefined || String(value).trim() === "") throw new Error(`${label} مطلوبة.`);
  const score = Number(value);
  if (!Number.isFinite(score) || score < 0 || score > 100) throw new Error(`${label} يجب أن تكون رقماً بين 0 و100.`);
  return score;
}
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}
function loadStudents() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(saved)) return [];
    return saved.flatMap(row => {
      try { return [new Student(row.name, row.grades, row.attendance, String(row.id || makeId()))]; }
      catch { return []; }
    });
  } catch { return []; }
}

const studentsList = loadStudents();
let editingId = null;
const form = document.getElementById("studentForm");
const nameInput = document.getElementById("studentName");
const gradeInputs = [1, 2, 3].map(number => document.getElementById(`grade${number}`));
const attendanceInput = document.getElementById("attendance");
const errorBox = document.getElementById("errorBox");
const successBox = document.getElementById("successBox");
const studentsDisplay = document.getElementById("studentsList");
const mercyReport = document.getElementById("mercyReport");
const searchInput = document.getElementById("searchInput");

function notify(box, message) {
  const other = box === errorBox ? successBox : errorBox;
  other.textContent = ""; other.classList.add("d-none");
  box.textContent = message; box.classList.remove("d-none");
}
function saveStudents() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(studentsList)); return true; }
  catch { notify(errorBox, "تعذر حفظ البيانات على هذا الجهاز. تحقق من مساحة التخزين في المتصفح."); return false; }
}
function renderStudents() {
  const query = searchInput.value.trim().toLocaleLowerCase("ar");
  const visible = studentsList.filter(student => student.name.toLocaleLowerCase("ar").includes(query));
  document.getElementById("studentCount").textContent = `${visible.length} من ${studentsList.length}`;
  document.getElementById("totalStudents").textContent = studentsList.length;
  const gradeValues = studentsList.flatMap(student => student.grades);
  document.getElementById("overallAverage").textContent = gradeValues.length ? (gradeValues.reduce((a, b) => a + b, 0) / gradeValues.length).toFixed(1) : "—";
  document.getElementById("overallAttendance").textContent = studentsList.length ? `${(studentsList.reduce((sum, student) => sum + student.attendance, 0) / studentsList.length).toFixed(1)}%` : "—";
  if (!visible.length) {
    studentsDisplay.innerHTML = `<tr><td class="empty-cell" colspan="8">${studentsList.length ? "لا توجد نتائج مطابقة للبحث." : "لم تتم إضافة طلاب بعد."}</td></tr>`;
    return;
  }
  studentsDisplay.innerHTML = visible.map((student, index) => `<tr>
    <td>${index + 1}</td><td class="fw-semibold student-name">${escapeHTML(student.name)}</td>
    ${student.grades.map(grade => `<td>${grade}</td>`).join("")}<td>${student.attendance}%</td>
    <td><span class="badge text-bg-light">${student.average.toFixed(2)}</span></td>
    <td class="row-actions"><button class="btn btn-sm btn-outline-primary" data-action="edit" data-id="${escapeHTML(student.id)}" type="button" aria-label="تعديل ${escapeHTML(student.name)}">تعديل</button>
    <button class="btn btn-sm btn-outline-danger" data-action="delete" data-id="${escapeHTML(student.id)}" type="button" aria-label="حذف ${escapeHTML(student.name)}">حذف</button></td></tr>`).join("");
}
function resetForm() {
  form.reset(); editingId = null;
  document.getElementById("formHeading").textContent = "إضافة طالب جديد";
  document.getElementById("submitButton").textContent = "＋ إضافة طالب";
  document.getElementById("cancelEdit").classList.add("d-none");
}

form.addEventListener("submit", event => {
  event.preventDefault();
  errorBox.classList.add("d-none"); successBox.classList.add("d-none");
  try {
    const wasEditing = Boolean(editingId);
    const student = new Student(nameInput.value, gradeInputs.map(input => input.value), attendanceInput.value, editingId || makeId());
    const previous = [...studentsList];
    if (editingId) studentsList.splice(0, studentsList.length, ...studentsList.map(item => item.id === editingId ? student : item));
    else studentsList.push(student);
    if (!saveStudents()) { studentsList.splice(0, studentsList.length, ...previous); renderStudents(); return; }
    resetForm(); renderStudents();
    notify(successBox, wasEditing ? "تم تحديث بيانات الطالب." : `تمت إضافة ${student.name} بنجاح.`);
  } catch (error) { notify(errorBox, error.message || "تعذر حفظ البيانات. راجع القيم المدخلة."); }
});

document.getElementById("cancelEdit").addEventListener("click", () => { resetForm(); errorBox.classList.add("d-none"); });
searchInput.addEventListener("input", renderStudents);
studentsDisplay.addEventListener("click", event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const student = studentsList.find(item => item.id === button.dataset.id);
  if (!student) return;
  if (button.dataset.action === "edit") {
    editingId = student.id; nameInput.value = student.name;
    student.grades.forEach((grade, index) => { gradeInputs[index].value = grade; });
    attendanceInput.value = student.attendance;
    document.getElementById("formHeading").textContent = `تعديل بيانات ${student.name}`;
    document.getElementById("submitButton").textContent = "حفظ التعديلات";
    document.getElementById("cancelEdit").classList.remove("d-none");
    form.scrollIntoView({ behavior: "smooth", block: "center" }); nameInput.focus();
  } else if (window.confirm(`هل تريد حذف سجل ${student.name}؟`)) {
    const index = studentsList.indexOf(student);
    studentsList.splice(index, 1);
    if (saveStudents()) { renderStudents(); notify(successBox, "تم حذف سجل الطالب."); }
    else { studentsList.splice(index, 0, student); renderStudents(); }
  }
});

document.getElementById("mercyButton").addEventListener("click", () => {
  const eligible = studentsList.filter(student => student.average >= 40 && student.average <= 49);
  if (!eligible.length) { mercyReport.innerHTML = '<p class="text-secondary mb-0">لا يوجد طلاب متوسطهم بين 40 و49 حالياً.</p>'; return; }
  const list = eligible.map(student => ({ name: student.name, adjusted: Math.min(100, student.average + 5) }));
  const average = list.reduce((sum, item) => sum + item.adjusted, 0) / list.length;
  mercyReport.innerHTML = `<p class="fw-bold mb-2">عدد الطلاب المستفيدين: ${list.length}</p><ul>${list.map(item => `<li><span class="fw-semibold">${escapeHTML(item.name)}</span> — المتوسط بعد الرأفة: ${item.adjusted.toFixed(2)}</li>`).join("")}</ul><p class="mb-0">متوسطهم بعد الرأفة: <strong class="text-primary">${average.toFixed(2)}</strong></p>`;
});

document.getElementById("exportButton").addEventListener("click", () => {
  if (!studentsList.length) { notify(errorBox, "أضف طالباً واحداً على الأقل قبل التصدير."); return; }
  const rows = [["اسم الطالب", "المادة الأولى", "المادة الثانية", "المادة الثالثة", "الحضور", "المتوسط"], ...studentsList.map(s => [s.name, ...s.grades, s.attendance, s.average.toFixed(2)])];
  const csv = "\uFEFF" + rows.map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a"); link.href = url; link.download = "نتائج-الطلاب.csv"; link.click(); URL.revokeObjectURL(url);
});

document.getElementById("mercyButton").disabled = false;
renderStudents();
