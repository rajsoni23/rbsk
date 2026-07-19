// automation.js
// PART 1

let students = [];
let currentIndex = 0;

let isRunning = false;
let isPaused = false;
let isStopped = false;

async function startAutomation() {

    const data = await chrome.storage.local.get([
        "students",
        "currentIndex"
    ]);

    students = data.students || [];
    currentIndex = data.currentIndex || 0;

    if (!students.length) {

        await log("No students found.");

        return;

    }

    isRunning = true;
    isPaused = false;
    isStopped = false;

    await dashboardStarted();

    processStudents();

}

async function processStudents() {

    while (currentIndex < students.length) {

        if (isStopped) {

            await dashboardStopped();

            return;

        }

        while (isPaused) {

            await sleep(500);

        }

        const student = students[currentIndex];

        await chrome.storage.local.set({

            currentStudent:
                student.studentName ||
                student.name ||
                "Unknown"

        });

        await log(
            "Processing " +
            (currentIndex + 1) +
            " / " +
            students.length
        );

        try {

            await fillStudent(student);

            currentIndex++;

            await chrome.storage.local.set({

                currentIndex,

                completed: currentIndex

            });

        } catch (e) {

            await log(e.message);

            let data =
                await chrome.storage.local.get(
                    "failedStudents"
                );

            let failed =
                data.failedStudents || [];

            failed.push(student);

            await chrome.storage.local.set({

                failedStudents: failed

            });

            currentIndex++;

        }

    }

    await dashboardFinished();

}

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

function sleep(ms) {

    return new Promise(resolve => {

        setTimeout(resolve, ms);

    });

}

async function log(message) {

    await appendLog(message);

    console.log(message);

}
// automation.js
// PART 2

async function fillStudent(student) {

    await waitForPage();

    await typeValue("#studentName", student.studentName || student.name);

    await typeValue("#fatherName", student.fatherName);

    await typeValue("#motherName", student.motherName);

    await typeValue("#mobileNo", student.mobile);

    await selectValue("#gender", student.gender);

    await typeValue("#age", student.age);

    await typeValue("#dob", student.dob);

    await selectValue("#classId", student.className);

    await typeValue("#address", student.address);

    await selectValue("#instituteType", student.instituteType);

    await wait(500);

    await selectValue("#instituteId", student.instituteName);

    await wait(500);

    const saveButton = await waitForElement(
        'button[type="submit"]'
    );

    saveButton.click();

    await log("Saved : " + (student.studentName || student.name));

    await waitForSuccess();

}

async function waitForPage() {

    await waitForElement("#studentName");

}

async function waitForElement(selector, timeout = 30000) {

    return new Promise((resolve, reject) => {

        const start = Date.now();

        const timer = setInterval(() => {

            const el = document.querySelector(selector);

            if (el) {

                clearInterval(timer);

                resolve(el);

                return;

            }

            if (Date.now() - start > timeout) {

                clearInterval(timer);

                reject(
                    new Error(
                        selector + " Not Found"
                    )
                );

            }

        }, 300);

    });

}

async function typeValue(selector, value) {

    if (value == null) return;

    const el = await waitForElement(selector);

    el.focus();

    el.value = "";

    el.dispatchEvent(
        new Event("input", {
            bubbles: true
        })
    );

    el.value = value;

    el.dispatchEvent(
        new Event("input", {
            bubbles: true
        })
    );

    el.dispatchEvent(
        new Event("change", {
            bubbles: true
        })
    );

}

async function selectValue(selector, value) {

    if (value == null) return;

    const select =
        await waitForElement(selector);

    [...select.options].forEach(option => {

        if (
            option.text.trim().toLowerCase() ===
                String(value).trim().toLowerCase() ||
            option.value === String(value)
        ) {

            select.value = option.value;

        }

    });

    select.dispatchEvent(
        new Event("change", {
            bubbles: true
        })
    );

}

function wait(ms) {

    return new Promise(resolve => {

        setTimeout(resolve, ms);

    });

}
// automation.js
// PART 3

async function waitForSuccess(timeout = 30000) {

    const start = Date.now();

    while (Date.now() - start < timeout) {

        if (await isSuccess()) {

            await log("Student Saved Successfully");

            return true;

        }

        if (await isValidationError()) {

            throw new Error("Validation Failed");

        }

        await wait(500);

    }

    throw new Error("Save Timeout");

}

async function isSuccess() {

    const successSelectors = [

        ".swal2-confirm",

        ".toast-success",

        ".alert-success",

        ".success",

        ".swal-button",

        ".swal-button--confirm"

    ];

    for (const selector of successSelectors) {

        const element = document.querySelector(selector);

        if (element) {

            if (
                element.offsetParent !== null ||
                getComputedStyle(element).display !== "none"
            ) {

                element.click();

                return true;

            }

        }

    }

    return false;

}

async function isValidationError() {

    const errorSelectors = [

        ".error",

        ".text-danger",

        ".invalid-feedback",

        ".alert-danger",

        ".swal2-error"

    ];

    for (const selector of errorSelectors) {

        const element = document.querySelector(selector);

        if (
            element &&
            element.offsetParent !== null
        ) {

            return true;

        }

    }

    return false;

}

async function clickElement(selector) {

    const element =
        await waitForElement(selector);

    element.scrollIntoView({

        behavior: "smooth",

        block: "center"

    });

    await wait(300);

    element.click();

}

async function clickButtonByText(text) {

    const buttons =
        document.querySelectorAll(

            "button,input[type='button'],input[type='submit'],a"

        );

    for (const button of buttons) {

        const label =

            (
                button.innerText ||

                button.value ||

                ""

            ).trim().toLowerCase();

        if (

            label === text.toLowerCase()

        ) {

            button.click();

            return true;

        }

    }

    throw new Error(

        text + " Button Not Found"

    );

}

async function saveProgress() {

    await chrome.storage.local.set({

        currentIndex,

        completed: currentIndex,

        totalStudents: students.length

    });

}

async function nextStudent() {

    currentIndex++;

    await saveProgress();

}

async function previousStudent() {

    if (currentIndex > 0) {

        currentIndex--;

        await saveProgress();

    }

}
// automation.js
// PART 4

async function openAddStudent() {

    try {

        await clickButtonByText("Add Student");

        await wait(1500);

    } catch {

        const btn = document.querySelector(
            "button[data-bs-target],button.btn-primary,.btn-primary"
        );

        if (btn) {

            btn.click();

            await wait(1500);

        }

    }

}

async function waitForModal() {

    const selectors = [

        ".modal.show",

        ".modal-dialog",

        "#studentModal",

        ".offcanvas.show"

    ];

    const start = Date.now();

    while (Date.now() - start < 30000) {

        for (const selector of selectors) {

            const element = document.querySelector(selector);

            if (element) {

                return;

            }

        }

        await wait(300);

    }

    throw new Error("Student Form Not Opened");

}

async function closeModal() {

    const buttons = document.querySelectorAll(

        ".btn-close,.close,[data-bs-dismiss='modal']"

    );

    if (buttons.length) {

        buttons[0].click();

        await wait(800);

    }

}

async function updateDashboard(student) {

    await chrome.storage.local.set({

        currentStudent:
            student.studentName ||
            student.name ||

            "",

        completed: currentIndex,

        totalStudents: students.length

    });

}

async function processSingleStudent(student) {

    await openAddStudent();

    await waitForModal();

    await fillStudent(student);

    await updateDashboard(student);

}

async function finishAutomation() {

    isRunning = false;

    isPaused = false;

    isStopped = false;

    await chrome.storage.local.set({

        status: "Completed",

        currentStudent: "Completed"

    });

    await dashboardFinished();

    await log("Automation Finished");

}

async function failStudent(student, error) {

    let data = await chrome.storage.local.get("failedStudents");

    let failed = data.failedStudents || [];

    failed.push({

        ...student,

        reason: error.message

    });

    await chrome.storage.local.set({

        failedStudents: failed

    });

    await log(

        "Failed : " +

        (student.studentName || student.name)

    );

}

async function successStudent(student) {

    await log(

        "Completed : " +

        (student.studentName || student.name)

    );

}
// automation.js
// PART 5 (FINAL)

async function runAutomation() {

    await startAutomation();

}

async function processStudents() {

    while (currentIndex < students.length) {

        if (isStopped) {

            await dashboardStopped();

            return;

        }

        while (isPaused) {

            await wait(500);

        }

        const student = students[currentIndex];

        try {

            await processSingleStudent(student);

            await successStudent(student);

        } catch (error) {

            console.error(error);

            await failStudent(student, error);

        }

        currentIndex++;

        await chrome.storage.local.set({

            currentIndex,

            completed: currentIndex,

            totalStudents: students.length,

            status: "Running"

        });

        updateProgress(

            currentIndex,

            students.length

        );

        await wait(800);

    }

    await finishAutomation();

}

async function restartAutomation() {

    currentIndex = 0;

    isStopped = false;

    isPaused = false;

    isRunning = false;

    await chrome.storage.local.set({

        currentIndex: 0,

        completed: 0,

        failedStudents: [],

        status: "Idle"

    });

    await dashboardStopped();

}

async function skipCurrentStudent() {

    currentIndex++;

    await chrome.storage.local.set({

        currentIndex,

        completed: currentIndex

    });

    await log("Student Skipped");

}

async function retryFailedStudents() {

    const data = await chrome.storage.local.get(

        "failedStudents"

    );

    const failed = data.failedStudents || [];

    if (!failed.length) {

        await log("No Failed Students");

        return;

    }

    students = failed;

    currentIndex = 0;

    await chrome.storage.local.set({

        failedStudents: [],

        totalStudents: students.length,

        completed: 0,

        currentIndex: 0

    });

    await startAutomation();

}

window.startAutomation = startAutomation;
window.pauseAutomation = pauseAutomation;
window.resumeAutomation = resumeAutomation;
window.stopAutomation = stopAutomation;

window.runAutomation = runAutomation;
window.restartAutomation = restartAutomation;
window.retryFailedStudents = retryFailedStudents;
window.skipCurrentStudent = skipCurrentStudent;

console.log("================================");
console.log("SHREE RBSK AUTOMATION READY");
console.log("automation.js Loaded Successfully");
console.log("================================");
