pdfjsLib.GlobalWorkerOptions.workerSrc =
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

let courses = [];

// 取得畫面元素
const fileInput = document.getElementById('fileInput');
const fileStatus = document.getElementById('fileStatus');
const courseList = document.getElementById('courseList');
const addCourseBtn = document.getElementById('addCourseBtn');
const runCalcBtn = document.getElementById('runCalcBtn');

// 1. 匯入成績單 PDF 或 TXT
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

// 2. 匯入「應修學分門檻」(.txt / .pdf)
// 只要檔案裡有類似「必修 72」、「選修: 28」、「通識：28」就會自動抓進去
document.getElementById('targetFileInput').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const text = await readFile(file);
  const reqMatch = text.match(/必修[：:\s]*(\d+)/);
  const elecMatch = text.match(/選修[：:\s]*(\d+)/);
  const genMatch = text.match(/通識[：:\s]*(\d+)/);

  if (reqMatch) document.getElementById('targetReq').value = reqMatch[1];
  if (elecMatch) document.getElementById('targetElec').value = elecMatch[1];
  if (genMatch) document.getElementById('targetGen').value = genMatch[1];

  alert('已讀取應修標準！（若格式不同可手動微調數字）');
});

// 3. 手動新增科目 / 學分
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

// 4. 點擊黃色圓形：進行演算
runCalcBtn.addEventListener('click', () => {
  const targetReq = Number(document.getElementById('targetReq').value) || 0;
  const targetElec = Number(document.getElementById('targetElec').value) || 0;
  const targetGen = Number(document.getElementById('targetGen').value) || 0;

  let req = 0, elec = 0, gen = 0;

  courses.forEach(c => {
    if (c.type === '必修') req += c.credits;
    else if (c.type === '選修') elec += c.credits;
    else if (c.type === '通識') gen += c.credits;
  });

  const missReq = Math.max(0, targetReq - req);
  const missElec = Math.max(0, targetElec - elec);
  const missGen = Math.max(0, targetGen - gen);

  document.getElementById('missReq').textContent = missReq;
  document.getElementById('missElec').textContent = missElec;
  document.getElementById('missGen').textContent = missGen;
  document.getElementById('missTotal').textContent = missReq + missElec + missGen;

  document.getElementById('totalCredits').textContent = req + elec + gen;
});

// 5. 更新右邊表格（使用 textContent 防止 XSS）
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

// 6. 左中小計算機（簡易加減乘除）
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
