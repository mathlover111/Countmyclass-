pdfjsLib.GlobalWorkerOptions.workerSrc =
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

let courses = [];

// 預設分類（含自由學分、他校，可自行增刪與修改數字）
let categories = [
  { name: '必修', target: 72 },
  { name: '選修', target: 28 },
  { name: '通識', target: 28 },
  { name: '自由學分', target: 0 },
  { name: '他校', target: 0 }
];

// 取得畫面元素
const fileInput = document.getElementById('fileInput');
const fileStatus = document.getElementById('fileStatus');
const courseList = document.getElementById('courseList');
const addCourseBtn = document.getElementById('addCourseBtn');
const runCalcBtn = document.getElementById('runCalcBtn');
const targetListEl = document.getElementById('targetList');
const missingListEl = document.getElementById('missingList');
const manualTypeEl = document.getElementById('manualType');

// 1. 渲染所有分類（左下門檻 + 中上下拉選單）
function renderCategories() {
  targetListEl.innerHTML = '';
  manualTypeEl.innerHTML = '';

  categories.forEach((cat, index) => {
    // 左下門檻列
    const row = document.createElement('div');
    row.className = 'target-item';

    const label = document.createElement('span');
    label.textContent = `${cat.name}：`;

    const input = document.createElement('input');
    input.type = 'number';
    input.min = '0';
    input.value = cat.target;
    input.addEventListener('input', () => {
      cat.target = Number(input.value) || 0;
    });

    const delBtn = document.createElement('button');
    delBtn.className = 'del-cat-btn';
    delBtn.textContent = '×';
    delBtn.title = '刪除此分類';
    delBtn.addEventListener('click', () => {
      categories.splice(index, 1);
      renderCategories();
    });

    row.append(label, input, delBtn);
    targetListEl.appendChild(row);

    // 同步更新中上的下拉選單
    const opt = document.createElement('option');
    opt.value = cat.name;
    opt.textContent = cat.name;
    manualTypeEl.appendChild(opt);
  });
}

// 2. 新增自訂分類
document.getElementById('addCatBtn').addEventListener('click', () => {
  const nameInput = document.getElementById('newCatName');
  const valInput = document.getElementById('newCatVal');

  const name = nameInput.value.trim();
  const target = Number(valInput.value) || 0;

  if (!name) {
    alert('請輸入分類名稱');
    return;
  }
  if (categories.some(c => c.name === name)) {
    alert('已經有這個分類囉！');
    return;
  }

  categories.push({ name, target });
  nameInput.value = '';
  valInput.value = '';
  renderCategories();
});

// 3. 匯入成績單 PDF 或 TXT
fileInput.addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;

  fileStatus.textContent = `已載入：${file.name}`;
  const rawText = await readFile(file);
  console.log('讀到的原始文字：\n', rawText);

  // TODO: 未來在這裡把 rawText 解析成 { name, type, credits } 加進 courses
  renderTable();
});

// 共用讀檔函式（TXT / PDF）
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

// 4. 匯入「應修學分門檻」(.txt / .pdf)
document.getElementById('targetFileInput').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const text = await readFile(file);
  categories.forEach(cat => {
    const regex = new RegExp(`${cat.name}[：:\\s]*(\\d+)`);
    const match = text.match(regex);
    if (match) cat.target = Number(match[1]);
  });

  renderCategories();
  alert('已讀取應修標準！（若格式不同可手動微調數字）');
});

// 5. 手動新增科目 / 學分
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

// 6. 點擊黃色圓形：進行演算
runCalcBtn.addEventListener('click', () => {
  missingListEl.innerHTML = '';

  let totalCredits = 0;
  let totalMissing = 0;

  // 統計各分類已修學分
  const earnedMap = {};
  courses.forEach(c => {
    totalCredits += c.credits;
    earnedMap[c.type] = (earnedMap[c.type] || 0) + c.credits;
  });

  // 逐一計算各分類缺少的學分
  categories.forEach(cat => {
    const earned = earnedMap[cat.name] || 0;
    const miss = Math.max(0, cat.target - earned);
    totalMissing += miss;

    const div = document.createElement('div');
    div.textContent = `${cat.name}缺：${miss}`;
    missingListEl.appendChild(div);
  });

  document.getElementById('missTotal').textContent = totalMissing;
  document.getElementById('totalCredits').textContent = totalCredits;
});

// 7. 更新右邊表格（使用 textContent 防止 XSS）
function renderTable() {
  courseList.innerHTML = '';
  courses.forEach((c, index) => {
    const tr = document.createElement('tr');

    const tdName = document.createElement('td');
    tdName.textContent = c.name;

    const tdType = document.createElement('td');
    tdType.textContent = c.type;

    const tdCredits = document.createElement('td');
    tdCredits.textContent = c.credits;

    const tdAction = document.createElement('td');
    const delBtn = document.createElement('button');
    delBtn.textContent = '刪除';
    delBtn.addEventListener('click', () => removeCourse(index));
    tdAction.appendChild(delBtn);

    tr.append(tdName, tdType, tdCredits, tdAction);
    courseList.appendChild(tr);
  });
}

function removeCourse(index) {
  courses.splice(index, 1);
  renderTable();
}

// 8. 左中小計算機（簡易加減乘除）
document.getElementById('miniCalcBtn').addEventListener('click', () => {
  const expr = document.getElementById('calcInput').value.trim();
  const resultEl = document.getElementById('calcResult');
  try {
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

// 初始化預設分類
renderCategories();
