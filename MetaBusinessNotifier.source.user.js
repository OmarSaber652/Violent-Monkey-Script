// ==UserScript==
// @name         Meta Business Notifier
// @namespace    OmarSaber
// @version      1.3
// @author       Omar Saber
// @description  Notify when a NEW incoming message arrives
// @match        https://business.facebook.com/latest/inbox/*
// @updateURL    https://raw.githubusercontent.com/OmarSaber652/Violent-Monkey-Script/master/MetaBusinessNotifier.user.js
// @downloadURL  https://raw.githubusercontent.com/OmarSaber652/Violent-Monkey-Script/master/MetaBusinessNotifier.user.js
// @grant        none
// ==/UserScript==

(function () {

    'use strict';

    //-----------------------------------
    // Debug
    //-----------------------------------

    const DEBUG = true;

    const LOG_STORAGE_KEY = "MetaBusinessNotifierLogs";
    const MAX_LOGS = 100;

    function log(message, data = null) {

        if (!DEBUG)
            return;

        const time = new Date().toLocaleTimeString();

        const entry = {
            time,
            message,
            data
        };

        if (data !== null)
            console.log(`[MetaNotifier ${time}] ${message}`, data);
        else
            console.log(`[MetaNotifier ${time}] ${message}`);

        try {

            let logs = JSON.parse(localStorage.getItem(LOG_STORAGE_KEY) || "[]");

            logs.push(entry);

            if (logs.length > MAX_LOGS)
                logs.shift();

            localStorage.setItem(
                LOG_STORAGE_KEY,
                JSON.stringify(logs)
            );

        } catch {

        }

    }


    function clearLogs() {

        localStorage.removeItem(LOG_STORAGE_KEY);

        log("Logs Cleared");

    }

    function showLogs() {

        console.table(
            JSON.parse(
                localStorage.getItem(LOG_STORAGE_KEY) || "[]"
            )
        );

    }

    window.showLogs = showLogs;
    window.clearLogs = clearLogs;
    clearLogs();

    log("==================================");
    log("Meta Business Notifier Started");
    log("Version: 1.2 Debug");
    log("==================================");

    //-----------------------------------
    // Notification Permission
    //-----------------------------------

    if (Notification.permission !== "granted") {

        log("Requesting notification permission");

        Notification.requestPermission().then(permission => {

            log("Notification permission", permission);

        });

    }
    else {

        log("Notification permission", Notification.permission);

    }

    //-----------------------------------
    // Wait Until Meta Loads
    //-----------------------------------

    function waitForThread() {

        const row = document.querySelector('[data-surface*="thread_row0"]');

        if (!row) {
            log("Waiting for thread...");
            setTimeout(waitForThread, 1000);
            return;
        }
        log("First thread found");
        start(row);

    }

    //-----------------------------------
    // Main
    //-----------------------------------

    let mutationCount = 0;
    let lastMutationTime = Date.now();
    function start(row) {
        log("Starting observer");
        let fingerprint = row.innerText.trim();
        log("Initial fingerprint saved");


        const observer = new MutationObserver(() => {

            mutationCount++;
            lastMutationTime = Date.now();

            const current = row.innerText.trim();

            if (current === fingerprint)
                return;

            fingerprint = current;

            //-----------------------------------
            // Ignore our own messages
            //-----------------------------------

            if (current.includes("أنت:")) {

                log("Ignored outgoing message");

                return;
            }

            //-----------------------------------
            // Incoming Message
            //-----------------------------------

            log("New incoming message", current);

            notify();

            playSound();

        });

        observer.observe(row, {
            childList: true,
            subtree: true,
            characterData: true
        });

        window.MetaObserver = observer;
        window.MetaRow = row;
        window.MetaThreadList = row.parentElement.parentElement.parentElement;

        log("Observer attached");
    }

    //-----------------------------------
    // Notification
    //-----------------------------------

    function notify() {

        if (Notification.permission !== "granted")
            return;

        new Notification("📩 رسالة جديدة", {
            body: "وصلت رسالة جديدة على Meta Business"
        });

    }

    //-----------------------------------
    // Sound
    //-----------------------------------

    const SOUND_BASE64 = `
    __SOUND_BASE64__
    `;
    function playSound() {

        const audio = new Audio(SOUND_BASE64);

        audio.volume = 0.7;

        audio.play().catch(error => {

            log("Audio play failed", error);

        });
    }

    setInterval(() => {

        log("Heartbeat", {
            mutations: mutationCount,
            secondsSinceLastMutation:
                Math.floor((Date.now() - lastMutationTime) / 1000)
        });

    }, 60000);

    waitForThread();

})();