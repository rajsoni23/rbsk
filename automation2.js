

"use strict";

// ======================================================
// GLOBAL STATE
// ======================================================

let screeningRunning = false;
let screeningPaused = false;
let screeningStopped = false;

let screeningStudents = [];
let screeningIndex = 0;

let screeningFailed = [];
let screeningCompleted = [];

let screeningStartTime = null;

let screeningStoragePending = false;

// ======================================================
// DOM CACHE
// ======================================================

const SCREENING_DOM_CACHE = new Map();

function getScreeningCached(selector) {

    const cached = SCREENING_DOM_CACHE.get(selector);

    if (cached && document.contains(cached)) {
        return cached;
    }

    const element = document.querySelector(selector);

    if (element) {
        SCREENING_DOM_CACHE.set(selector, element);
    }

    return element;
}

function clearScreeningCache() {
    SCREENING_DOM_CACHE.clear();
}

// ======================================================
// START
// ======================================================

async function startScreeningAutomation() {

    if (screeningRunning) return;

    const data = await chrome.storage.local.get([
        "students",
        "currentIndex",
        "failedStudents"
    ]);

    screeningStudents = data.students || [];
    screeningIndex = data.currentIndex || 0;
    screeningFailed = data.failedStudents || [];
    screeningCompleted = [];

    if (!screeningStudents.length) {

        await appendLog("No Screening Data Found");
        return;
    }

    screeningRunning = true;
    screeningPaused = false;
    screeningStopped = false;
    screeningStartTime = Date.now();

    await dashboardStarted();
    await appendLog("Loaded " + screeningStudents.length + " Students");

    processScreeningQueue();
}

// ======================================================
// MAIN QUEUE
// ======================================================

async function processScreeningQueue() {

    while (
        screeningRunning &&
        screeningIndex < screeningStudents.length
    ) {

        if (screeningStopped) {

            await dashboardStopped();
            break;
        }

        while (
            screeningPaused &&
            !screeningStopped
        ) {

            await screeningSleep(300);
        }

        if (screeningStopped) break;

        const student =
            screeningStudents[screeningIndex];

        try {

            await updateScreeningDashboard(student);

            await processScreeningStudent(student);

            screeningCompleted.push(student);

            screeningIndex++;

            await saveScreeningProgress();

        }

        catch (error) {

            console.error(error);

            screeningFailed.push({

                ...student,

                reason: error.message,

                module: "Screening"

            });

            screeningIndex++;

            await saveScreeningProgress();

        }

        await screeningSleep(500);

    }

    if (
        screeningIndex >= screeningStudents.length
    ) {

        await finishScreeningAutomation();

    }

}

// ======================================================
// SAVE PROGRESS
// ======================================================

async function saveScreeningProgress() {

    await chrome.storage.local.set({

        currentIndex: screeningIndex,

        completed: screeningIndex,

        totalStudents: screeningStudents.length,

        failedStudents: screeningFailed,

        completedStudents: screeningCompleted,

        status: screeningPaused
            ? "Paused"
            : "Running"

    });

    await flushScreeningDashboard();

}

// ======================================================
// DASHBOARD STORAGE
// ======================================================

async function flushScreeningDashboard() {

    if (screeningStoragePending) return;

    screeningStoragePending = true;

    try {

        await chrome.storage.local.set({

            currentIndex: screeningIndex,

            completed: screeningIndex,

            totalStudents: screeningStudents.length,

            failedStudents: screeningFailed,

            completedStudents: screeningCompleted,

            currentStudent:
                screeningStudents[screeningIndex]?.studentName ||
                screeningStudents[screeningIndex]?.name ||
                "",

            failed: screeningFailed.length,

            running: screeningRunning,

            paused: screeningPaused,

            status:
                screeningPaused
                    ? "Paused"
                    : "Running"

        });

    }

    finally {

        screeningStoragePending = false;

    }

}

async function updateScreeningDashboard(student) {

    await chrome.storage.local.set({

        currentIndex: screeningIndex,

        completed: screeningIndex,

        totalStudents: screeningStudents.length,

        currentStudent:
            student.studentName ||
            student.name ||
            "",

        running: screeningRunning,

        paused: screeningPaused,

        failed: screeningFailed.length,

        status:
            screeningPaused
                ? "Paused"
                : "Running"

    });

}

// ======================================================
// CONTROLS
// ======================================================

function pauseScreening() {

    screeningPaused = true;

    dashboardPaused();

}

function resumeScreening() {

    screeningPaused = false;

    dashboardResumed();

}

function stopScreening() {

    screeningStopped = true;

    screeningRunning = false;

}

async function restartScreeningAutomation() {

    screeningRunning = false;
    screeningPaused = false;
    screeningStopped = false;

    screeningIndex = 0;

    screeningCompleted = [];
    screeningFailed = [];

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
// LOGGER
// ======================================================

async function screeningLog(message) {

    await appendLog(message);

    console.log(message);

}

// ======================================================
// UTILITIES
// ======================================================

function screeningSleep(ms) {

    return new Promise(resolve => {

        setTimeout(resolve, ms);

    });

}

async function waitForScreeningElement(
    selector,
    timeout = 30000
) {

    const start = Date.now();

    while (
        Date.now() - start < timeout
    ) {

        const element =
            getScreeningCached(selector);

        if (element) {

            return element;

        }

        await screeningSleep(250);

    }

    throw new Error(
        selector + " Not Found"
    );

}

async function waitForScreeningButton(
    text,
    timeout = 30000
) {

    const start = Date.now();

    while (
        Date.now() - start < timeout
    ) {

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

            return (
                label ===
                text.trim().toLowerCase()
            );

        });

        if (button) {

            return button;

        }

        await screeningSleep(250);

    }

    throw new Error(
        text + " Button Not Found"
    );

}

// ======================================================
// GLOBAL EXPORTS
// ======================================================

window.startScreeningAutomation =
    startScreeningAutomation;

window.pauseScreening =
    pauseScreening;

window.resumeScreening =
    resumeScreening;

window.stopScreening =
    stopScreening;

window.restartScreeningAutomation =
    restartScreeningAutomation;
// ======================================================
// automation2.js
// PART 2
// REGISTRATION WORKFLOW
// ======================================================

async function processScreeningStudent(student) {

    await screeningLog(
        "Processing : " +
        (student.studentName || student.name)
    );

    await clickAddNewChild();

    await clickProceedButton();

    await waitForRegistrationForm();

    await fillRegistrationForm(student);

    await clickSaveAndStartScreening();

    await waitForScreeningForm();

    await fillInitialScreening(student);

    await waitForUserToCompleteScreening();

    clearScreeningCache();

    await screeningLog(
        "Completed : " +
        (student.studentName || student.name)
    );

}

// ======================================================
// ADD NEW CHILD
// ======================================================

async function clickAddNewChild() {

    const button =
        await waitForScreeningButton(
            "+ Add New Child"
        );

    button.scrollIntoView({
        block: "center"
    });

    await screeningSleep(300);

    button.click();

    await screeningSleep(1200);

}

// ======================================================
// PROCEED
// ======================================================

async function clickProceedButton() {

    const button =
        await waitForScreeningButton(
            "Proceed"
        );

    button.scrollIntoView({
        block: "center"
    });

    await screeningSleep(300);

    button.click();

    await screeningSleep(1500);

}

// ======================================================
// WAIT REGISTRATION FORM
// ======================================================

async function waitForRegistrationForm(
    timeout = 30000
) {

    const start = Date.now();

    while (
        Date.now() - start < timeout
    ) {

        const studentName =
            document.querySelector(
                '[name="studentName"]'
            );

        const age =
            document.querySelector(
                '[name="age"]'
            );

        if (
            studentName &&
            age
        ) {

            return;

        }

        await screeningSleep(250);

    }

    throw new Error(
        "Registration Form Not Opened"
    );

}

// ======================================================
// REGISTRATION FORM
// ======================================================

async function fillRegistrationForm(student) {

    await screeningSetInput(
        "studentName",
        student.studentName ||
        student.name
    );

    await screeningSetInput(
        "age",
        student.age
    );

    await screeningSetGender(
        student.gender
    );

    await screeningSetInput(
        "motherName",
        student.motherName
    );

    await screeningSetInput(
        "fatherName",
        student.fatherName
    );

    await screeningSetInput(
        "mobile",
        student.mobile
    );

    await screeningSetInput(
        "address",
        student.address
    );

    await screeningSetSelect(
        "className",
        student.className
    );

}

// ======================================================
// SAVE & START SCREENING
// ======================================================

async function clickSaveAndStartScreening() {

    const selectors = [

        'button[form="add-student-form"]',

        'button[type="submit"]'

    ];

    for (const selector of selectors) {

        const button =
            document.querySelector(selector);

        if (!button) continue;

        button.scrollIntoView({
            block: "center"
        });

        await screeningSleep(300);

        button.click();

        await screeningSleep(1500);

        return;

    }

    throw new Error(
        "Save & Start Screening Button Not Found"
    );

}

// ======================================================
// WAIT SCREENING FORM
// ======================================================

async function waitForScreeningForm(
    timeout = 30000
) {

    const start = Date.now();

    while (
        Date.now() - start < timeout
    ) {

        const weight =
            document.querySelector(
                '[name="weight"]'
            );

        const height =
            document.querySelector(
                '[name="height"]'
            );

        if (
            weight &&
            height
        ) {

            return;

        }

        await screeningSleep(250);

    }

    throw new Error(
        "Screening Form Not Opened"
    );

}// ======================================================
// automation2.js
// PART 3
// SCREENING FORM FILLING ENGINE
// ======================================================

async function fillInitialScreening(student) {

    await screeningSetInput(
        "weight",
        student.weight
    );

    await screeningSetInput(
        "height",
        student.height
    );

    await screeningSetInput(
        "headCircumference",
        student.headCircumference
    );

    await screeningSetInput(
        "muac",
        student.muac
    );

    await screeningSetSelect(
        "visionLeft",
        student.visionLeft
    );

    await screeningSetSelect(
        "visionRight",
        student.visionRight
    );

}

// ======================================================
// WAIT USER COMPLETION
// ======================================================

async function waitForUserToCompleteScreening(
    timeout = 0
) {

    await screeningLog(
        "Waiting For User..."
    );

    const start = Date.now();

    while (true) {

        if (screeningStopped) {

            throw new Error(
                "Screening Stopped"
            );

        }

        const button = [...document.querySelectorAll("button")]

            .find(btn =>

                (
                    btn.innerText ||
                    ""
                )

                .trim()

                .toLowerCase()

                ===

                "+ add new child"

                .toLowerCase()

            );

        if (
            button &&
            button.offsetParent !== null
        ) {

            await screeningLog(
                "User Finished Screening"
            );

            await screeningSleep(800);

            return;

        }

        if (

            timeout > 0 &&

            Date.now() - start > timeout

        ) {

            throw new Error(
                "User Completion Timeout"
            );

        }

        await screeningSleep(500);

    }

}

// ======================================================
// INPUT ENGINE
// ======================================================

async function screeningSetInput(
    name,
    value
) {

    if (

        value === undefined ||

        value === null ||

        value === ""

    ) {

        return;

    }

    const selectors = [

        `[name="${name}"]`,

        `#${name}`

    ];

    let input = null;

    for (const selector of selectors) {

        input =
            getScreeningCached(selector);

        if (input) break;

    }

    if (!input) {

        console.warn(
            name + " Not Found"
        );

        return;

    }

    input.focus();

    const setter =
        Object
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

    await screeningSleep(100);

}

// ======================================================
// SELECT ENGINE
// ======================================================

async function screeningSetSelect(
    name,
    value
) {

    if (

        value === undefined ||

        value === null ||

        value === ""

    ) {

        return;

    }

    const selectors = [

        `[name="${name}"]`,

        `#${name}`

    ];

    let select = null;

    for (const selector of selectors) {

        select =
            getScreeningCached(selector);

        if (select) break;

    }

    if (!select) {

        console.warn(
            name + " Not Found"
        );

        return;

    }

    const target =
        String(value)
        .trim()
        .toLowerCase();

    [...select.options].forEach(option => {

        if (

            option.text
            .trim()
            .toLowerCase() === target ||

            option.value ===
            String(value)

        ) {

            select.value =
                option.value;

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

    await screeningSleep(150);

}

// ======================================================
// GENDER
// ======================================================

async function screeningSetGender(
    gender
) {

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

    await screeningSetSelect(
        "gender",
        value
    );

}
// ======================================================
// automation2.js
// PART 4
// FINISH + RETRY + HELPERS + EXPORTS
// ======================================================

// ======================================================
// FINISH
// ======================================================

async function finishScreeningAutomation() {

    screeningRunning = false;
    screeningPaused = false;
    screeningStopped = false;

    await chrome.storage.local.set({

        status: "Completed",

        completed: screeningStudents.length,

        totalStudents: screeningStudents.length,

        currentStudent: "",

        currentIndex: screeningStudents.length,

        failedStudents: screeningFailed,

        completedStudents: screeningCompleted

    });

    await dashboardFinished();

    await screeningLog(
        "Screening Automation Completed"
    );

}

// ======================================================
// RETRY FAILED
// ======================================================

async function retryFailedScreening() {

    if (!screeningFailed.length) {

        await screeningLog(
            "No Failed Students"
        );

        return;

    }

    screeningStudents =
        screeningFailed.map(student => ({

            ...student

        }));

    screeningFailed = [];

    screeningCompleted = [];

    screeningIndex = 0;

    screeningRunning = false;
    screeningPaused = false;
    screeningStopped = false;

    await chrome.storage.local.set({

        students: screeningStudents,

        failedStudents: [],

        completedStudents: [],

        currentIndex: 0,

        completed: 0,

        totalStudents: screeningStudents.length,

        status: "Idle"

    });

    await startScreeningAutomation();

}

// ======================================================
// SKIP CURRENT STUDENT
// ======================================================

async function skipScreeningStudent() {

    screeningIndex++;

    await saveScreeningProgress();

}

// ======================================================
// RESET
// ======================================================

async function resetScreening() {

    screeningRunning = false;
    screeningPaused = false;
    screeningStopped = false;

    screeningStudents = [];

    screeningCompleted = [];

    screeningFailed = [];

    screeningIndex = 0;

    clearScreeningCache();

    await chrome.storage.local.set({

        currentIndex: 0,

        completed: 0,

        totalStudents: 0,

        failedStudents: [],

        completedStudents: [],

        currentStudent: "",

        status: "Idle"

    });

    await dashboardStopped();

}

// ======================================================
// WAIT UNTIL ADD NEW CHILD RETURNS
// ======================================================

async function waitForNextStudentButton(
    timeout = 0
) {

    const start = Date.now();

    while (true) {

        const buttons = [

            ...document.querySelectorAll("button")

        ];

        const addButton = buttons.find(btn =>

            (
                btn.innerText ||
                ""
            )

            .trim()

            .toLowerCase()

            ===

            "+ add new child"

            .toLowerCase()

        );

        if (

            addButton &&

            addButton.offsetParent !== null

        ) {

            return addButton;

        }

        if (

            timeout > 0 &&

            Date.now() - start > timeout

        ) {

            throw new Error(
                "Add New Child Button Timeout"
            );

        }

        await screeningSleep(500);

    }

}

// ======================================================
// OPTIONAL INPUT
// ======================================================

async function screeningOptionalInput(
    name,
    value
) {

    try {

        await screeningSetInput(
            name,
            value
        );

    }

    catch {}

}

// ======================================================
// OPTIONAL SELECT
// ======================================================

async function screeningOptionalSelect(
    name,
    value
) {

    try {

        await screeningSetSelect(
            name,
            value
        );

    }

    catch {}

}

// ======================================================
// EXPORTS
// ======================================================

window.retryFailedScreening =
    retryFailedScreening;

window.resetScreening =
    resetScreening;

window.skipScreeningStudent =
    skipScreeningStudent;

window.finishScreeningAutomation =
    finishScreeningAutomation;

// ======================================================
// READY
// ======================================================
// ======================================================
// automation2.js
// PART 5
// FINAL HELPERS
// ======================================================

// ======================================================
// CLICK BUTTON BY TEXT
// ======================================================

async function clickScreeningButton(text) {

    const button =
        await waitForScreeningButton(text);

    button.scrollIntoView({
        block: "center"
    });

    await screeningSleep(200);

    button.click();

    await screeningSleep(1000);

}

// ======================================================
// WAIT UNTIL ELEMENT DISAPPEARS
// ======================================================

async function waitUntilGone(
    selector,
    timeout = 30000
) {

    const start = Date.now();

    while (
        Date.now() - start < timeout
    ) {

        const element =
            document.querySelector(selector);

        if (!element) {

            return;

        }

        await screeningSleep(250);

    }

    throw new Error(
        selector + " Still Visible"
    );

}

// ======================================================
// WAIT UNTIL ELEMENT APPEARS
// ======================================================

async function waitUntilVisible(
    selector,
    timeout = 30000
) {

    const start = Date.now();

    while (
        Date.now() - start < timeout
    ) {

        const element =
            document.querySelector(selector);

        if (
            element &&
            element.offsetParent !== null
        ) {

            return element;

        }

        await screeningSleep(250);

    }

    throw new Error(
        selector + " Not Visible"
    );

}

// ======================================================
// SAFE CLICK
// ======================================================

async function safeClick(selector) {

    const element =
        await waitUntilVisible(selector);

    element.scrollIntoView({

        block: "center"

    });

    await screeningSleep(200);

    element.click();

}

// ======================================================
// SAFE SELECT
// ======================================================

async function safeSelect(name, value) {

    try {

        await screeningSetSelect(
            name,
            value
        );

    }

    catch (e) {

        console.warn(e);

    }

}

// ======================================================
// SAFE INPUT
// ======================================================

async function safeInput(name, value) {

    try {

        await screeningSetInput(
            name,
            value
        );

    }

    catch (e) {

        console.warn(e);

    }

}

// ======================================================
// EXPORT ADDITIONAL HELPERS
// ======================================================

window.clickScreeningButton =
    clickScreeningButton;

window.waitUntilVisible =
    waitUntilVisible;

window.waitUntilGone =
    waitUntilGone;

window.safeClick =
    safeClick;

window.safeInput =
    safeInput;

window.safeSelect =
    safeSelect;

// ======================================================
// VERSION
// ======================================================

window.SHREE_SCREENING_VERSION = "3.0.0";

// ======================================================
// READY
// ======================================================

// ======================================================
// automation2.js
// PART 6
// RECOVERY + RESUME + LOCKING + COMPATIBILITY
// ======================================================

// Prevent duplicate queue execution
let screeningQueueRunning = false;

// ======================================================
// START SAFE QUEUE
// ======================================================

async function startScreeningQueue() {

    if (screeningQueueRunning) return;

    screeningQueueRunning = true;

    try {

        await processScreeningQueue();

    }

    finally {

        screeningQueueRunning = false;

    }

}

// ======================================================
// RESUME AFTER PAGE REFRESH
// ======================================================

async function restoreScreeningState() {

    const data = await chrome.storage.local.get([

        "students",

        "currentIndex",

        "failedStudents",

        "completedStudents",

        "status"

    ]);

    screeningStudents =
        data.students || [];

    screeningIndex =
        data.currentIndex || 0;

    screeningFailed =
        data.failedStudents || [];

    screeningCompleted =
        data.completedStudents || [];

    if (

        data.status === "Running" &&

        screeningStudents.length

    ) {

        screeningRunning = true;
        screeningPaused = false;
        screeningStopped = false;

        await screeningLog(
            "Restored Previous Session"
        );

        startScreeningQueue();

    }

}

// ======================================================
// RESUME MANUALLY
// ======================================================

async function resumeScreeningAutomation() {

    if (

        screeningRunning ||

        screeningStudents.length === 0

    ) {

        return;

    }

    screeningRunning = true;
    screeningPaused = false;
    screeningStopped = false;

    await screeningLog(
        "Resuming Automation"
    );

    startScreeningQueue();

}

// ======================================================
// STORAGE SYNC
// ======================================================

chrome.storage.onChanged.addListener(

    changes => {

        if (

            changes.currentIndex

        ) {

            screeningIndex =
                changes.currentIndex.newValue || 0;

        }

        if (

            changes.failedStudents

        ) {

            screeningFailed =
                changes.failedStudents.newValue || [];

        }

    }

);

// ======================================================
// KEEP DASHBOARD UPDATED
// ======================================================

setInterval(async () => {

    if (!screeningRunning) return;

    await flushScreeningDashboard();

}, 1000);

// ======================================================
// PAGE VISIBILITY
// ======================================================

document.addEventListener(

    "visibilitychange",

    () => {

        if (

            document.hidden ||

            !screeningRunning

        ) {

            return;

        }

        flushScreeningDashboard();

    }

);

// ======================================================
// BEFORE UNLOAD
// ======================================================

window.addEventListener(

    "beforeunload",

    () => {

        flushScreeningDashboard();

    }

);

// ======================================================
// AUTO RESTORE
// ======================================================

restoreScreeningState();

// ======================================================
// EXPORTS
// ======================================================

window.restoreScreeningState =
    restoreScreeningState;

window.resumeScreeningAutomation =
    resumeScreeningAutomation;

window.startScreeningQueue =
    startScreeningQueue;

// ======================================================
// automation2.js
// PART 7
// FINAL STABILITY + VALIDATION + SAFE HELPERS
// ======================================================

// Prevent accidental multiple starts
let screeningInitialized = false;

// ======================================================
// INITIALIZE
// ======================================================

async function initializeScreeningAutomation() {

    if (screeningInitialized) return;

    screeningInitialized = true;

    try {

        await restoreScreeningState();

    }

    catch (e) {

        console.error(e);

    }

}

// ======================================================
// SAFE STORAGE UPDATE
// ======================================================

async function screeningStorageUpdate(data) {

    try {

        await chrome.storage.local.set(data);

    }

    catch (e) {

        console.error("Storage Error", e);

    }

}

// ======================================================
// SAFE LOG
// ======================================================

async function safeScreeningLog(message) {

    try {

        await appendLog(message);

    }

    catch (e) {

        console.log(message);

    }

}

// ======================================================
// SAFE DASHBOARD
// ======================================================

async function safeDashboard(method) {

    try {

        if (typeof method === "function") {

            await method();

        }

    }

    catch (e) {

        console.error(e);

    }

}

// ======================================================
// STUDENT VALIDATION
// ======================================================

function validateStudent(student) {

    if (!student) {

        throw new Error(
            "Student Object Missing"
        );

    }

    if (

        !student.studentName &&
        !student.name

    ) {

        throw new Error(
            "Student Name Missing"
        );

    }

}

// ======================================================
// SCREENING VALIDATION
// ======================================================

function validateScreeningFields(student) {

    student.weight ??= "";
    student.height ??= "";
    student.headCircumference ??= "";
    student.muac ??= "";
    student.visionLeft ??= "";
    student.visionRight ??= "";

    return student;

}

// ======================================================
// PROCESS WRAPPER
// ======================================================

async function processStudentSafely(student) {

    validateStudent(student);

    student = validateScreeningFields(student);

    await processScreeningStudent(student);

}

// ======================================================
// MEMORY CLEANUP
// ======================================================

function cleanupScreeningMemory() {

    clearScreeningCache();

    if (

        SCREENING_DOM_CACHE.size > 0

    ) {

        SCREENING_DOM_CACHE.clear();

    }

}

// ======================================================
// FINISH CLEANUP
// ======================================================

async function finalCleanup() {

    cleanupScreeningMemory();

    screeningRunning = false;
    screeningPaused = false;
    screeningStopped = false;

}

// ======================================================
// GLOBAL ERROR HANDLER
// ======================================================

window.addEventListener(

    "unhandledrejection",

    e => {

        console.error(
            "Unhandled Promise",
            e.reason
        );

    }

);

window.addEventListener(

    "error",

    e => {

        console.error(
            "Runtime Error",
            e.error
        );

    }

);

// ======================================================
// EXPORTS
// ======================================================

window.initializeScreeningAutomation =
    initializeScreeningAutomation;

window.processStudentSafely =
    processStudentSafely;

window.cleanupScreeningMemory =
    cleanupScreeningMemory;

window.finalCleanup =
    finalCleanup;

window.validateStudent =
    validateStudent;

// ======================================================
// STARTUP
// ======================================================

initializeScreeningAutomation();

