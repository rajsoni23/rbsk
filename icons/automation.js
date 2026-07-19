// ======================================================
// automation.js
// PART 1
// FOUNDATION + QUEUE ENGINE
// ======================================================

"use strict";

// ======================================================
// GLOBAL STATE
// ======================================================

let students = [];

let currentIndex = 0;

let isRunning = false;

let isPaused = false;

let isStopped = false;

let failedStudents = [];

let completedStudents = [];

let lastInstituteType = "";

let lastInstituteName = "";

let startTime = null;

// ===============================
// DOM CACHE
// ===============================

const DOM_CACHE = new Map();

function getCached(selector) {

    const cached = DOM_CACHE.get(selector);

    if (cached && document.contains(cached)) {
        return cached;
    }

    const element = document.querySelector(selector);

    if (element) {
        DOM_CACHE.set(selector, element);
    }

    return element;
}

function clearDomCache() {
    DOM_CACHE.clear();
}


// ======================================================
// START AUTOMATION
// ======================================================

async function startAutomation() {

    if (isRunning) return;

    const data = await chrome.storage.local.get([

        "students",

        "currentIndex",

        "failedStudents"

    ]);

    students = data.students || [];

    currentIndex = data.currentIndex || 0;

    failedStudents = data.failedStudents || [];

    if (!students.length) {

        await log("No Excel Data Found");

        return;

    }

    isRunning = true;

    isPaused = false;

    isStopped = false;

    startTime = Date.now();

    await dashboardStarted();

    await log(`Loaded ${students.length} Students`);

    processQueue();

}


// ======================================================
// MAIN QUEUE
// ======================================================

async function processQueue() {

    while (

        currentIndex < students.length &&

        isRunning

    ) {

        if (isStopped) {

            await dashboardStopped();

            break;

        }

        while (

            isPaused &&

            !isStopped

        ) {

            await sleep(300);

        }

        if (isStopped) break;

        const student = students[currentIndex];

        try {

            await updateDashboard(student);

            await processStudent(student);

            completedStudents.push(student);

            currentIndex++;

            await saveProgress();

        }

        catch (error) {

            console.error(error);

            failedStudents.push({

                ...student,

                reason: error.message

            });

            currentIndex++;

            await saveProgress();

        }

        await sleep(500);

    }

    if (

        currentIndex >= students.length

    ) {

        await finishAutomation();

    }

}


// ======================================================
// SAVE PROGRESS
// ======================================================

async function saveProgress() {

    await chrome.storage.local.set({

        currentIndex,

        completed: currentIndex,

        totalStudents: students.length,

        failedStudents,

        completedStudents,

        status: isPaused

            ? "Paused"

            : "Running"

    });

}
let storageUpdatePending = false;

async function flushDashboardState() {

    if (storageUpdatePending) return;

    storageUpdatePending = true;

    try {

        await chrome.storage.local.set({

            currentIndex,

            completed: currentIndex,

            totalStudents: students.length,

            failedStudents,

            completedStudents,

            currentStudent:
                students[currentIndex]?.studentName ||
                students[currentIndex]?.name ||
                "",

            failed: failedStudents.length,

            running: isRunning,

            paused: isPaused,

            status: isPaused ? "Paused" : "Running"

        });

    } finally {

        storageUpdatePending = false;

    }

}
//await flushDashboardState();


// ======================================================
// CONTROLS
// ======================================================

function pauseAutomation() {

    isPaused = true;

    dashboardPaused();

}

function resumeAutomation() {

    isPaused = false;

    dashboardResumed();

}

function stopAutomation() {

    isStopped = true;

    isRunning = false;

}


// ======================================================
// RESTART
// ======================================================

async function restartAutomation() {

    currentIndex = 0;

    failedStudents = [];

    completedStudents = [];

    isRunning = false;

    isPaused = false;

    isStopped = false;

    lastInstituteType = "";

    lastInstituteName = "";

    await chrome.storage.local.set({

        currentIndex: 0,

        completed: 0,

        failedStudents: [],

        completedStudents: [],

        status: "Idle"

    });

    await dashboardStopped();

}


// ======================================================
// RETRY FAILED
// ======================================================

async function retryFailedStudents() {

    if (

        !failedStudents.length

    ) {

        await log("No Failed Students");

        return;

    }

    students = failedStudents.map(

        student => ({

            ...student

        })

    );

    failedStudents = [];

    currentIndex = 0;

    await saveProgress();

    await startAutomation();

}


// ======================================================
// FINISH
// ======================================================

async function finishAutomation() {

    isRunning = false;

    isPaused = false;

    isStopped = false;

    await chrome.storage.local.set({

        status: "Completed",

        completed: students.length,

        currentStudent: ""

    });

    await dashboardFinished();

    await log("Automation Finished");

}


// ======================================================
// DASHBOARD
// ======================================================

let storageUpdatePending = false;

async function flushDashboardState(student) {

    if (storageUpdatePending) return;

    storageUpdatePending = true;

    try {

        await chrome.storage.local.set({

            currentIndex,

            completed: currentIndex,

            totalStudents: students.length,

            failedStudents,

            completedStudents,

            currentStudent:
                student?.studentName ||
                student?.name ||
                "",

            failed: failedStudents.length,

            running: isRunning,

            paused: isPaused,

            status: isPaused ? "Paused" : "Running"

        });

    } finally {

        storageUpdatePending = false;

    }

}


// ======================================================
// LOGGER
// ======================================================

async function log(message) {

    await appendLog(message);

    console.log(message);

}


// ======================================================
// UTILS
// ======================================================

function sleep(ms) {

    return new Promise(resolve => {

        setTimeout(resolve, ms);

    });

}


// ======================================================
// GLOBAL EXPORTS
// ======================================================

window.startAutomation = startAutomation;

window.pauseAutomation = pauseAutomation;

window.resumeAutomation = resumeAutomation;

window.stopAutomation = stopAutomation;

window.restartAutomation = restartAutomation;

window.retryFailedStudents = retryFailedStudents;



// ======================================================
// WAIT FOR ELEMENT
// ======================================================

async function waitForElement(selector, timeout = 30000) {

    const start = Date.now();

    while (Date.now() - start < timeout) {

        
		const element = getCached(selector);

        if (element) {

            return element;

        }

        await sleep(200);

    }

    throw new Error(selector + " Not Found");

}


// ======================================================
// WAIT FOR BUTTON
// ======================================================

async function waitForButton(text, timeout = 30000) {

    const start = Date.now();

    while (Date.now() - start < timeout) {

        const buttons = [

            ...document.querySelectorAll(

                "button,input[type='button'],input[type='submit'],a"

            )

        ];

        const button = buttons.find(btn => {

            const label = (

                btn.innerText ||

                btn.value ||

                ""

            ).trim().toLowerCase();

            return label === text.trim().toLowerCase();

        });

        if (button) {

            return button;

        }

        await sleep(250);

    }

    throw new Error(text + " Button Not Found");

}


// ======================================================
// GET REACT INPUT
// ======================================================

function getReactSelectInput(labelText) {

    const labels = [

        ...document.querySelectorAll("label")

    ];

    const label = labels.find(label =>

        label.innerText

            .trim()

            .toLowerCase()

            .includes(

                labelText

                    .trim()

                    .toLowerCase()

            )

    );

    if (!label) {

        throw new Error(

            labelText + " Label Not Found"

        );

    }

    const parent =

        label.parentElement;

    if (!parent) {

        throw new Error(

            labelText + " Parent Not Found"

        );

    }

    const input =

        parent.querySelector(

            'input[role="combobox"]'

        );

    if (!input) {

        throw new Error(

            labelText + " Input Not Found"

        );

    }

    return input;

}


// ======================================================
// WAIT ENABLED
// ======================================================

async function waitUntilEnabled(input, timeout = 30000) {

    const start = Date.now();

    while (Date.now() - start < timeout) {

        if (

            !input.disabled &&

            !input.readOnly

        ) {

            return;

        }

        await sleep(250);

    }

    throw new Error(

        "React Input Disabled"

    );

}


// ======================================================
// SELECT REACT OPTION
// ======================================================

async function selectReactOption(input, value) {

    value =

        String(value || "").trim();

    input.focus();

    input.click();

    await sleep(300);

    input.value = "";

    input.dispatchEvent(

        new InputEvent(

            "input",

            {

                bubbles: true

            }

        )

    );

    await sleep(200);

    input.value = value;

    input.dispatchEvent(

        new InputEvent(

            "input",

            {

                bubbles: true,

                data: value,

                inputType: "insertText"

            }

        )

    );

    await sleep(1200);

    input.dispatchEvent(

        new KeyboardEvent(

            "keydown",

            {

                key: "ArrowDown",

                bubbles: true

            }

        )

    );

    await sleep(300);

    input.dispatchEvent(

        new KeyboardEvent(

            "keydown",

            {

                key: "Enter",

                bubbles: true

            }

        )

    );

    await sleep(1200);

}


// ======================================================
// SELECT INSTITUTE TYPE
// ======================================================

async function selectInstituteType(type) {

    if (!type) return;

    await log(

        "Institute Type : " + type

    );

    const input =

        getReactSelectInput(

            "Institute Type"

        );

    await waitUntilEnabled(input);

    await selectReactOption(

        input,

        type

    );

}


// ======================================================
// SELECT INSTITUTE NAME
// ======================================================

async function selectInstituteName(name) {

    if (!name) return;

    await log(

        "Institute Name : " + name

    );

    const input =

        getReactSelectInput(

            "Institutes"

        );

    await waitUntilEnabled(input);

    await selectReactOption(

        input,

        name

    );

}


// ======================================================
// ENSURE INSTITUTE
// ======================================================

async function ensureInstitute(student) {

    if (

        student.instituteType === lastInstituteType &&

        student.instituteName === lastInstituteName

    ) {

        return;

    }

    await selectInstituteType(

        student.instituteType

    );

    await sleep(1200);

    await selectInstituteName(

        student.instituteName

    );

    await sleep(1500);

    lastInstituteType =

        student.instituteType;

    lastInstituteName =

        student.instituteName;

}


// ======================================================
// ADD STUDENT
// ======================================================

async function clickAddStudent() {

    const button =

        await waitForButton(

            "Add Student"

        );

    button.scrollIntoView({

        block: "center"

    });

    await sleep(300);

    button.click();

    await sleep(1000);

}


// ======================================================
// PROCEED
// ======================================================

async function clickProceed() {

    const button =

        await waitForButton(

            "Proceed"

        );

    button.scrollIntoView({

        block: "center"

    });

    await sleep(300);

    button.click();

    await sleep(1200);

}


// ======================================================
// automation.js
// PART 3
// STUDENT REGISTRATION ENGINE
// ======================================================


// ======================================================
// PROCESS ONE STUDENT
// ======================================================

async function processStudent(student) {

    await log(
        "Processing : " +
        (student.studentName || student.name)
    );

    // Select Institute only when changed
    await ensureInstitute(student);

    // Open Registration
    await clickAddStudent();

    // Proceed Button
    await clickProceed();

    // Wait Registration Form
    await waitForStudentForm();

    // Fill Registration Form
    await fillStudentForm(student);

    // Save
    await clickSave();

    // Wait Save Success
    await waitForSaveSuccess();

    // Wait Modal Close
    await waitForModalClose();
    clearDomCache();
    await log(
        "Completed : " +
        (student.studentName || student.name)
    );

}


// ======================================================
// WAIT STUDENT FORM
// ======================================================

async function waitForStudentForm(timeout = 30000) {

    const selectors = [

        '[name="studentName"]',

        "#studentName",

        '[name="fatherName"]',

        "#fatherName"

    ];

    const start = Date.now();

    while (Date.now() - start < timeout) {

        for (const selector of selectors) {

            if (document.querySelector(selector)) {

                return;

            }

        }

        await sleep(250);

    }

    throw new Error(
        "Student Registration Form Not Opened"
    );

}


// ======================================================
// SAVE BUTTON
// ======================================================

async function clickSave() {

    const selectors = [

        'button[type="submit"][form="modal-form"]',

        'button[type="submit"]',

        ".btn-primary"

    ];

    for (const selector of selectors) {

        
		const button = getCached(selector);

        if (button) {

            button.scrollIntoView({

                block: "center"

            });

            await sleep(300);

            button.click();

            return;

        }

    }

    throw new Error(
        "Save Button Not Found"
    );

}


// ======================================================
// WAIT SAVE SUCCESS
// ======================================================

async function waitForSaveSuccess(timeout = 30000) {

    const start = Date.now();

    while (Date.now() - start < timeout) {

        if (await isSaveSuccessful()) {

            return;

        }

        if (await hasValidationError()) {

            throw new Error(
                "Validation Failed"
            );

        }

        await sleep(300);

    }

    throw new Error(
        "Student Save Timeout"
    );

}


// ======================================================
// WAIT MODAL CLOSE
// ======================================================

async function waitForModalClose(timeout = 30000) {

    const start = Date.now();

    while (Date.now() - start < timeout) {

        const form =

            document.querySelector(

                '[name="studentName"]'

            ) ||

            document.querySelector(

                "#studentName"

            );

        if (!form) {

            break;

        }

        await sleep(250);

    }

    await waitForButton("Add Student");

}


// ======================================================
// SAVE SUCCESS
// ======================================================

async function isSaveSuccessful() {

    const selectors = [

        ".swal2-confirm",

        ".swal-button",

        ".swal-button--confirm",

        ".toast-success",

        ".alert-success",

        ".success"

    ];

    for (const selector of selectors) {

        const element =

            document.querySelector(selector);

        if (

            element &&

            element.offsetParent !== null

        ) {

            try {

                element.click();

            }

            catch {}

            return true;

        }

    }

    return false;

}


// ======================================================
// VALIDATION
// ======================================================

async function hasValidationError() {

    const selectors = [

        ".text-danger",

        ".invalid-feedback",

        ".alert-danger",

        ".swal2-error",

        ".error"

    ];

    for (const selector of selectors) {

        const element =

            document.querySelector(selector);

        if (

            element &&

            element.offsetParent !== null

        ) {

            return true;

        }

    }

    return false;

}

// PART 4


async function fillStudentForm(student) {

    await setInput(
        "studentName",
        student.studentName || student.name
    );

    await setInput(
        "fatherName",
        student.fatherName
    );

    await setInput(
        "motherName",
        student.motherName
    );

    await setInput(
        "mobile",
        student.mobile
    );

    await setInput(
        "age",
        student.age
    );

    await setInput(
        "dob",
        student.dob
    );

    await setInput(
        "address",
        student.address
    );

    await setGender(
        student.gender
    );

    await setClass(
        student.className
    );

}


// ======================================================
// INPUT
// ======================================================

async function setInput(name, value) {

    if (
        value === undefined ||
        value === null
    ) {
        return;
    }

    const selectors = [

        `[name="${name}"]`,

        `#${name}`

    ];

    let input = null;

    for (const selector of selectors) {

        input = getCached(selector);

        if (input) break;

    }

    if (!input) {

        console.warn(
            name + " Not Found"
        );

        return;

    }

    input.focus();

    const setter = Object
        .getOwnPropertyDescriptor(

            HTMLInputElement.prototype,

            "value"

        ).set;

    setter.call(
        input,
        String(value)
    );

    input.dispatchEvent(
        new Event(
            "input",
            {
                bubbles: true
            }
        )
    );

    input.dispatchEvent(
        new Event(
            "change",
            {
                bubbles: true
            }
        )
    );

    input.blur();

    await sleep(100);

}


// ======================================================
// SELECT
// ======================================================

async function setSelect(name, value) {

    if (
        value === undefined ||
        value === null
    ) {
        return;
    }

    const selectors = [

        `[name="${name}"]`,

        `#${name}`

    ];

    let select = null;

    for (const selector of selectors) {

        select = getCached(selector);
        if (select) break;

    }

    if (!select) {

        console.warn(
            name + " Not Found"
        );

        return;

    }

    const text =

        String(value)

            .trim()

            .toLowerCase();

    [...select.options].forEach(option => {

        if (

            option.text

                .trim()

                .toLowerCase() === text ||

            option.value === String(value)

        ) {

            select.value = option.value;

        }

    });

    select.dispatchEvent(

        new Event(

            "change",

            {

                bubbles: true

            }

        )

    );

    await sleep(150);

}


// ======================================================
// GENDER
// ======================================================

async function setGender(gender) {

    if (!gender) return;

    let value = "M";

    switch (

        String(gender)

        .trim()

        .toLowerCase()

    ) {

        case "male":

            value = "M";

            break;

        case "female":

            value = "F";

            break;

        case "transgender":

            value = "T";

            break;

    }

    await setSelect(

        "gender",

        value

    );

}


// ======================================================
// CLASS
// ======================================================

async function setClass(className) {

    if (

        className === undefined ||

        className === null

    ) {

        return;

    }

    await setSelect(

        "className",

        className

    );

}


// ======================================================
// SCROLL
// ======================================================

async function scrollIntoView(selector) {

    const element =

        await waitForElement(selector);

    element.scrollIntoView({

        behavior: "smooth",

        block: "center"

    });

    await sleep(300);

}


// ======================================================
// CLICK
// ======================================================

async function click(selector) {

    const element =

        await waitForElement(selector);

    element.scrollIntoView({

        behavior: "smooth",

        block: "center"

    });

    await sleep(200);

    element.click();

}


// ======================================================
// OPTIONAL FIELD
// ======================================================

async function optionalInput(name, value) {

    try {

        await setInput(

            name,

            value

        );

    }

    catch {

    }

}


// ======================================================
// OPTIONAL SELECT
// ======================================================

async function optionalSelect(name, value) {

    try {

        await setSelect(

            name,

            value

        );

    }

    catch {

    }

}

// PART 5

// LOAD EXCEL FILE
// ======================================================

async function loadExcel(file) {

    return new Promise((resolve, reject) => {

        const reader = new FileReader();

        reader.onload = e => {

            try {

                const workbook = XLSX.read(
                    e.target.result,
                    {
                        type: "binary"
                    }
                );

                const sheet =
                    workbook.Sheets[
                        workbook.SheetNames[0]
                    ];

                const json =
                    XLSX.utils.sheet_to_json(
                        sheet,
                        {
                            defval: ""
                        }
                    );

                const rows =
                    json.map(normalizeStudent);

                resolve(rows);

            }

            catch (err) {

                reject(err);

            }

        };

        reader.onerror = reject;

        reader.readAsBinaryString(file);

    });

}


// ======================================================
// NORMALIZE EXCEL ROW
// ======================================================

function normalizeStudent(row) {

    const get = (...keys) => {

        for (const key of keys) {

            if (
                row[key] !== undefined &&
                row[key] !== null &&
                row[key] !== ""
            ) {

                return String(row[key]).trim();

            }

        }

        return "";

    };

    return {

        instituteType: get(
            "Institute Type",
            "InstituteType",
            "Institute",
            "Type"
        ),

        instituteName: get(
            "Institute Name",
            "InstituteName",
            "School",
            "Institute"
        ),

        studentName: get(
            "Student Name",
            "StudentName",
            "Name"
        ),

        fatherName: get(
            "Father Name",
            "FatherName"
        ),

        motherName: get(
            "Mother Name",
            "MotherName"
        ),

        gender: get(
            "Gender"
        ),

        age: get(
            "Age"
        ),

        dob: get(
            "DOB",
            "Date Of Birth"
        ),

        mobile: get(
            "Mobile",
            "Mobile Number",
            "Phone"
        ),

        className: get(
            "Class",
            "Class Name"
        ),

        address: get(
            "Address"
        )

    };

}


// ======================================================
// IMPORT EXCEL
// ======================================================

async function importExcel(file) {

    students = await loadExcel(file);

    currentIndex = 0;

    failedStudents = [];

    completedStudents = [];

    await chrome.storage.local.set({

        students,

        currentIndex,

        failedStudents,

        completedStudents,

        totalStudents: students.length

    });

    await log(
        students.length +
        " Students Imported"
    );

}


// ======================================================
// PICK EXCEL
// ======================================================

async function chooseExcel() {

    return new Promise(resolve => {

        const input =
            document.createElement("input");

        input.type = "file";

        input.accept =
            ".xlsx,.xls";

        input.onchange = async e => {

            const file =
                e.target.files[0];

            if (!file) return;

            await importExcel(file);

            resolve();

        };

        input.click();

    });

}


// ======================================================
// INITIALIZE
// ======================================================

async function initializeAutomation() {

    if (!window.XLSX) {

        throw new Error(
            "xlsx.full.min.js Not Loaded"
        );

    }

    await chooseExcel();

    await startAutomation();

}


// ======================================================
// AUTO EXPORT
// ======================================================

window.initializeAutomation =
    initializeAutomation;

window.importExcel =
    importExcel;

window.loadExcel =
    loadExcel;



//Part 1 — Queue engine (Start/Pause/Resume/Stop)
//✔ Part 2 — Institute Type & Institute Name (React Select)
//✔ Part 3 — Registration workflow (Add Student → Proceed → Save)
//✔ Part 4 — Form filling engine
//✔ Part 5 — Excel import & row normalization
