pdfjsLib.GlobalWorkerOptions.workerSrc =
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

let courses = [];

// 取得畫面元素
const fileInput = document.getElementById('fileInput');
const fileStatus = document.getElementById('fileStatus');
const courseList = document.getElementById('courseList');
const addCourseBtn = document.getElementById('addCourseBtn');
const runCalcBtn = document.getElementById('runCalcBtn');

// 1. 匯入 PDF 或 TXT
fileInput.addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;

  fileStatus.textContent = `已載入：${file.name}`;
  const rawText = await readFile(file);
  console.log('讀到的原始文字：\n', rawText);

  // TODO: 未來在這裡把 rawText 解析成 { name, type, credits } 加進 courses
  renderTable();
});

async function readFile(file) {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.txt')) {
    return await file.text();
  }
  if (lower.endsWith('.pdf')) {
    const buffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
    let text = '';
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      text += content.items.map(item => item.str).join(' ') + '\n';
    }
    return text;
  }
  return '';
}

// 2. 手動新增科目 / 學分
addCourseBtn.addEventListener('click', () => {
  const nameInput = document.getElementById('manualName');
  const creditsInput = document.getElementById('manualCredits');
  const typeInput = document.getElementById('manualType');

  const name = nameInput.value.trim();
  const credits = Number(creditsInput.value);
  const type = typeInput.value;

  if (!name || !credits || credits <= 0) {
    alert('請輸入科目名稱與正確的學分數');
    return;
  }

  courses.push({ name, type, credits });
  nameInput.value = '';
  creditsInput.value = '';
  renderTable();
});

// 3. 點擊黃色圓形：進行演算
runCalcBtn.addEventListener('click', () => {
  const target = Number(document.getElementById('requiredTarget').value) || 0;

  let total = 0;
  let required = 0;

  courses.forEach(c => {
    total += c.credits;
    if (c.type === '必修') required += c.credits;
  });

  const missing = Math.max(0, target - required);

  document.getElementById('requiredTotal').textContent = required;
  document.getElementById('missingCredits').textContent = missing;
  document.getElementById('totalCredits').textContent = total;
});

// 4. 更新右邊表格
function renderTable() {
  courseList.innerHTML = '';
  courses.forEach((c, index) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${c.name}</td>
      <td>${c.type}</td>
      <td>${c.credits}</td>
      <td><button onclick="removeCourse(${index})">刪除</button></td>
    `;
    courseList.appendChild(tr);
  });
}

function removeCourse(index) {
  courses.splice(index, 1);
  renderTable();
}

// 5. 左中小計算機（簡易加減乘除）
document.getElementById('miniCalcBtn').addEventListener('click', () => {
  const expr = document.getElementById('calcInput').value.trim();
  const resultEl = document.getElementById('calcResult');
  try {
    // 僅允許數字與基本運算符號
    if (!/^[0-9+\-*/().\s]+$/.test(expr)) {
      resultEl.textContent = '結果：格式錯誤';
      return;
    }
    const val = Function(`"use strict"; return (${expr})`)();
    resultEl.textContent = `結果：${val}`;
  } catch {
    resultEl.textContent = '結果：錯誤';
  }
});
