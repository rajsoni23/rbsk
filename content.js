

if (window.__RBSK_DASHBOARD__) {
    throw new Error("Dashboard Already Loaded");
}

window.__RBSK_DASHBOARD__ = true;

let excelData = [];

let dashboard;
let body;
let logBox;

let progressFill;
let progressText;

let startBtn;
let pauseBtn;
let resumeBtn;
let stopBtn;

let currentStudent;

let dragging = false;
let offsetX = 0;
let offsetY = 0;

createDashboard();

function createDashboard() {

    dashboard = document.createElement("div");

    dashboard.id = "rbsk-dashboard";

    dashboard.innerHTML = `
<div id="rbsk-header">

<div id="rbsk-title">
 SHREE RBSK
</div>

<div id="rbsk-minimize">
—
</div>

</div>

<div id="rbsk-body">

<div class="rbsk-card">

<label>
Excel File
</label>

<input
type="file"
id="excelFile"
accept=".xlsx,.xls">

</div>

<div class="rbsk-card">

<label>

Automation

</label>

<select id="automationMode">

<option value="student">

Student Entry

</option>

<option value="screening">

Child Screening

</option>

</select>

</div>

<div class="rbsk-card">

<label>

Progress

</label>

<div id="progressBar">

<div id="progressFill"></div>

</div>

<div id="progressText">

0 / 0

</div>

</div>

<div class="rbsk-card">

<label>

Current Student

</label>

<div id="currentStudent">

Waiting...

</div>

</div>

<div class="rbsk-card">

<label>

Logs

</label>

<div id="logBox">

Ready...

</div>

</div>

<div id="rbsk-buttons">

<button id="startBtn">

▶ Start

</button>

<button id="pauseBtn">

⏸ Pause

</button>

<button id="resumeBtn">

▶ Resume

</button>

<button id="stopBtn">

■ Stop

</button>
	
<button id="resetBtn">

🔄Reset

</button>	

</div>

</div>
`;

    document.body.appendChild(dashboard);

    addStyle();

    cache();

    enableDrag();

}

function cache() {

    body =
        document.getElementById("rbsk-body");

    logBox =
        document.getElementById("logBox");

    progressFill =
        document.getElementById("progressFill");

    progressText =
        document.getElementById("progressText");

    currentStudent =
        document.getElementById("currentStudent");

    startBtn =
        document.getElementById("startBtn");

    pauseBtn =
        document.getElementById("pauseBtn");

    resumeBtn =
        document.getElementById("resumeBtn");

    stopBtn =
        document.getElementById("stopBtn");
     resetBtn =
        document.getElementById("resetBtn");
}

function addStyle() {

    const style =
        document.createElement("style");

    style.textContent = `

#rbsk-dashboard{

position:fixed;

top:20px;

right:20px;

width:360px;

background:#fff;

border-radius:12px;

box-shadow:0 15px 35px rgba(0,0,0,.25);

z-index:999999;

font-family:Arial;

overflow:hidden;

}

#rbsk-header{

background:#1565c0;

color:white;

padding:12px;

display:flex;

justify-content:space-between;

align-items:center;

cursor:move;

font-weight:bold;

}

#rbsk-minimize{

cursor:pointer;

font-size:20px;

}

#rbsk-body{

padding:15px;

}

.rbsk-card{

margin-bottom:14px;

}

.rbsk-card label{

display:block;

margin-bottom:6px;

font-weight:bold;

}

input[type=file],
select{

width:100%;

padding:8px;

box-sizing:border-box;

}

#progressBar{

height:18px;

background:#ddd;

border-radius:20px;

overflow:hidden;

}

#progressFill{

width:0%;

height:100%;

background:#4caf50;

transition:.3s;

}

#progressText{

margin-top:5px;

font-size:13px;

}

#currentStudent{

padding:8px;

background:#f3f3f3;

border-radius:6px;

}

#logBox{

height:180px;

overflow:auto;

background:#111;

color:#00ff7b;

padding:10px;

border-radius:6px;

font-size:12px;

}

#rbsk-buttons{

display:grid;

grid-template-columns:1fr 1fr;

gap:10px;

}

#rbsk-buttons button{

padding:10px;

font-weight:bold;

border:none;

border-radius:6px;

cursor:pointer;

}

#startBtn{

background:#4caf50;

color:white;

}

#pauseBtn{

background:#ff9800;

color:white;

}

#resumeBtn{

background:#1976d2;

color:white;

}

#stopBtn{

background:#f44336;

color:white;

}
#resetBtn{

background:#f44336;

color:white;

}	

`;

    document.head.appendChild(style);

}

function enableDrag(){

const header=

document.getElementById("rbsk-header");

header.onmousedown=function(e){

dragging=true;

const rect=

dashboard.getBoundingClientRect();

offsetX=e.clientX-rect.left;

offsetY=e.clientY-rect.top;

};

document.onmousemove=function(e){

if(!dragging)return;

dashboard.style.left=(e.clientX-offsetX)+"px";

dashboard.style.top=(e.clientY-offsetY)+"px";

dashboard.style.right="auto";

};

document.onmouseup=function(){

dragging=false;

};

}
// ===============================
// PART 2
// ===============================

document
.getElementById("excelFile")
.addEventListener("change", loadExcel);

startBtn.onclick = startAutomationClick;
pauseBtn.onclick = pauseAutomationClick;
resumeBtn.onclick = resumeAutomationClick;
stopBtn.onclick = stopAutomationClick;

document
.getElementById("rbsk-minimize")
.onclick = toggleDashboard;

async function loadExcel(e){

    const file = e.target.files[0];

    if(!file){

        addLog("No Excel Selected");

        return;

    }

    addLog("Reading Excel...");

    const buffer =
    await file.arrayBuffer();

    const workbook =
    XLSX.read(buffer,{
        type:"array"
    });

    const sheet =
    workbook.Sheets[
        workbook.SheetNames[0]
    ];

    excelData =
    XLSX.utils.sheet_to_json(sheet,{
        defval:""
    });

    await chrome.storage.local.set({

        students:excelData,

        currentIndex:0,

        completed:0,

        failed:0,

        totalStudents:
        excelData.length,

        status:"Ready",

        logs:[]

    });

    updateProgress(
        0,
        excelData.length
    );

    addLog(
        excelData.length+
        " Records Loaded"
    );

}

async function startAutomationClick(){

    if(
        excelData.length===0
    ){

        addLog(
            "Please Select Excel"
        );

        return;

    }

    const mode =
    document.getElementById(
        "automationMode"
    ).value;

    addLog(
        "Automation Started"
    );

    await chrome.storage.local.set({

        status:"Running"

    });

    if(mode==="student"){

        startAutomation();

    }else{

        startScreeningAutomation();

    }

}

async function pauseAutomationClick(){

    const mode =
    document.getElementById(
        "automationMode"
    ).value;

    await chrome.storage.local.set({

        status:"Paused"

    });

    addLog("Paused");

    if(mode==="student"){

        pauseAutomation();

    }else{

        pauseScreening();

    }

}

async function resumeAutomationClick(){

    const mode =
    document.getElementById(
        "automationMode"
    ).value;

    await chrome.storage.local.set({

        status:"Running"

    });

    addLog("Resumed");

    if(mode==="student"){

        resumeAutomation();

    }else{

        resumeScreening();

    }

}

async function stopAutomationClick(){

    const mode =
    document.getElementById(
        "automationMode"
    ).value;

    await chrome.storage.local.set({

        status:"Stopped"

    });

    addLog("Stopped");

    if(mode==="student"){

        stopAutomation();

    }else{

        stopScreening();

    }

}

function toggleDashboard(){

    if(body.style.display==="none"){

        body.style.display="block";

        return;

    }

    body.style.display="none";

}

function addLog(message){

    const time = new Date().toLocaleTimeString();

    const row = document.createElement("div");
    row.textContent = `[${time}] ${message}`;

    logBox.appendChild(row);

    logBox.scrollTop = logBox.scrollHeight;

}
function updateProgress(done,total){

    const percent =
    total===0
    ?0
    :(done/total)*100;

    progressFill.style.width =
    percent+"%";

    progressText.innerText =
    done+" / "+total;

}

chrome.storage.onChanged.addListener(async (changes, area) => {

    if (area !== "local") return;

    await safeRefreshDashboard();

});

restoreDashboard();

async function restoreDashboard(){

    const data =
    await chrome.storage.local.get();

    updateProgress(

        data.completed||0,

        data.totalStudents||0

    );

    currentStudent.innerText=
    data.currentStudent||
    "Waiting...";

    if(data.logs){

        logBox.innerHTML="";

        [...data.logs]
        .reverse()
        .forEach(item=>{

            logBox.innerHTML+=
            `<div>

${item.time}

&nbsp;&nbsp;

${item.message}

</div>`;

        });

    }

    addLog("Dashboard Ready");

}
let refreshPending = false;

async function safeRefreshDashboard() {

    if (refreshPending) return;

    refreshPending = true;

    try {
        await refreshDashboard();
    } finally {
        refreshPending = false;
    }

}
// ===============================
// PART 3
// STORAGE + LIVE STATUS + HELPERS
// ===============================

let dashboardStatus = "Idle";

async function setStatus(status){

    dashboardStatus = status;

    await chrome.storage.local.set({

        status

    });

}

async function clearDashboard(){

    await chrome.storage.local.set({

        completed:0,

        failed:0,

        currentIndex:0,

        currentStudent:"Waiting...",

        status:"Idle",

        logs:[]

    });

    logBox.innerHTML="";

    updateProgress(0,0);

    currentStudent.innerText="Waiting...";

}

async function refreshDashboard(){

    const data =
    await chrome.storage.local.get();

    updateProgress(

        data.completed||0,

        data.totalStudents||0

    );

    currentStudent.innerText =
    data.currentStudent||
    "Waiting...";

    dashboardStatus =
    data.status||
    "Idle";

    renderLogs(
        data.logs||[]
    );

}

function renderLogs(logs){

    logBox.innerHTML="";

    logs
    .slice()
    .reverse()
    .forEach(item=>{

        const row =
        document.createElement("div");

        row.textContent =
`${item.time}  ${item.message}`;
        logBox.appendChild(row);

    });

    logBox.scrollTop =
    logBox.scrollHeight;

}

async function appendLog(message){

    const data =
    await chrome.storage.local.get("logs");

    const logs =
    data.logs||[];

    logs.unshift({

        time:new Date()
        .toLocaleTimeString(),

        message

    });

    if(logs.length>300){

        logs.length=300;

    }

    await chrome.storage.local.set({

        logs

    });

}

async function resetAutomation(){

    await chrome.storage.local.set({

        currentIndex:0,

        completed:0,

        failed:0,

        currentStudent:"Waiting...",

        status:"Idle"

    });

    updateProgress(

        0,

        excelData.length

    );

}

window.addEventListener(

"beforeunload",

async()=>{

    await chrome.storage.local.set({

        dashboardOpen:true

    });

}

);

document.addEventListener(

"visibilitychange",

()=>{

    if(

        document.visibilityState==="visible"

    ){

        refreshDashboard();

    }

}

);


// ===============================
// GLOBAL FUNCTIONS
// automation.js
// automation2.js
// ===============================

window.rbskDashboard={

log:appendLog,

status:setStatus,

refresh:refreshDashboard,

reset:resetAutomation

};

// ===============================
// AUTO RESTORE
// ===============================

(async()=>{

    const data =
    await chrome.storage.local.get();

    if(data.dashboardOpen){

        refreshDashboard();

    }

})();
// ===============================
// PART 4
// AUTO SAVE + BUTTON STATE
// ===============================

function setButtons(running){

    startBtn.disabled = running;

    pauseBtn.disabled = !running;

    resumeBtn.disabled = !running;

    stopBtn.disabled = !running;

}

async function automationStarted(){

    setButtons(true);

    await setStatus("Running");

    await appendLog("Automation Started");

}

async function automationPaused(){

    await setStatus("Paused");

    await appendLog("Automation Paused");

}

async function automationResumed(){

    await setStatus("Running");

    await appendLog("Automation Resumed");

}

async function automationStopped(){

    setButtons(false);

    await setStatus("Stopped");

    await appendLog("Automation Stopped");

}

async function automationFinished(){

    setButtons(false);

    await setStatus("Completed");

    await appendLog("Automation Completed");

}

// =====================================
// STORAGE LISTENER
// =====================================

chrome.storage.onChanged.addListener((changes, area) => {

    if (area !== "local") return;

    if (!changes.status) return;

    switch (changes.status.newValue) {

        case "Running":
        case "Paused":
            setButtons(true);
            break;

        case "Completed":
        case "Stopped":
        case "Idle":
            setButtons(false);
            break;

    }

});

// =====================================
// EXPORT FOR AUTOMATION FILES
// =====================================

window.dashboardStarted =
automationStarted;

window.dashboardPaused =
automationPaused;

window.dashboardResumed =
automationResumed;

window.dashboardStopped =
automationStopped;

window.dashboardFinished =
automationFinished;

// =====================================
// INITIAL STATE
// =====================================

setButtons(false);

refreshDashboard();

// =====================================
// OPTIONAL KEYBOARD SHORTCUTS
// =====================================

document.addEventListener("keydown",(e)=>{

    if(e.ctrlKey && e.key==="F9"){

        startAutomationClick();

    }

    if(e.ctrlKey && e.key==="F10"){

        pauseAutomationClick();

    }

    if(e.ctrlKey && e.key==="F11"){

        resumeAutomationClick();

    }

    if(e.ctrlKey && e.key==="F12"){

        stopAutomationClick();

    }

});

// =====================================
// FLOATING PANEL Z-INDEX FIX
// =====================================

dashboard.addEventListener("mousedown",()=>{

    dashboard.style.zIndex="999999999";

});


// =====================================
// RESET DASHBOARD
// =====================================

async function resetDashboard(){

    excelData = [];

    logBox.innerHTML = "";

    updateProgress(0,0);

    currentStudent.innerText = "Waiting...";

    document.getElementById("excelFile").value = "";

    await chrome.storage.local.clear();

    addLog("Dashboard Reset");

}

// =====================================
// DOWNLOAD FAILED LIST
// =====================================

async function exportFailedStudents(){

    const data =
    await chrome.storage.local.get(
        "failedStudents"
    );

    const failed =
    data.failedStudents || [];

    if(failed.length===0){

        addLog("No Failed Students");

        return;

    }

    const worksheet =
    XLSX.utils.json_to_sheet(failed);

    const workbook =
    XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(

        workbook,

        worksheet,

        "Failed Students"

    );

    XLSX.writeFile(

        workbook,

        "FailedStudents.xlsx"

    );

    addLog(

        "FailedStudents.xlsx Exported"

    );

}

// =====================================
// RIGHT CLICK MENU
// =====================================

dashboard.addEventListener(

"contextmenu",

(e)=>{

    e.preventDefault();

    const action = prompt(

`Dashboard Menu

1 = Reset Dashboard

2 = Export Failed Students

3 = Refresh Dashboard`

    );

    switch(action){

        case "1":

            resetDashboard();

            break;

        case "2":

            exportFailedStudents();

            break;

        case "3":

            refreshDashboard();

            break;

    }

}

// =====================================
// AUTO REFRESH
// =====================================

);



// =====================================
// AUTO RESTORE
// =====================================

(async()=>{

const data=

await chrome.storage.local.get();

if(

data.students

&&

data.students.length

){

excelData=

data.students;

updateProgress(

data.completed||0,

data.totalStudents||0

);

currentStudent.innerText=

data.currentStudent||

"Waiting...";

renderLogs(

data.logs||[]

);

}

})();



// =====================================
// SAFE ERROR HANDLER
// =====================================

window.addEventListener("error", (e) => {

    console.error(e.error);

    try {
        console.log("ERROR :", e.message);
    } catch {}

});
// =====================================
// SAFE PROMISE ERROR
// =====================================

window.addEventListener("unhandledrejection", (e) => {

    console.error(e.reason);

    try {
        console.log("PROMISE :", e.reason);
    } catch {}

});

// =====================================
// STARTUP
// =====================================

(async()=>{

await refreshDashboard();

await appendLog(

"Dashboard Initialized"

);

})();

// =====================================
// PUBLIC API
// =====================================

window.RBSKDashboard={

refresh:refreshDashboard,

reset:resetDashboard,

log:appendLog,

status:setStatus,

finish:automationFinished,

pause:automationPaused,

resume:automationResumed,

start:automationStarted,

stop:automationStopped

};

// =====================================
// END
