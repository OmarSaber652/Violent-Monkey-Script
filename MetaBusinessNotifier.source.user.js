// ==UserScript==
// @name         Meta Business Notifier
// @namespace    OmarSaber
// @version      1.4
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
    // Notification Permission
    //-----------------------------------

    if (Notification.permission !== "granted") {
        Notification.requestPermission();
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
            console.error("Audio Error:", error);
        });    }

    //-----------------------------------
    // Boot Helpers
    //-----------------------------------

    function initialize() {

        const threadRow = getCurrentThreadRow();

        if (!threadRow) {
            setTimeout(initialize, 1000);
            return;
        }
        currentThreadRow = threadRow;
        attachObserver(threadRow);
    }

    //-----------------------------------
    // Observer State
    //-----------------------------------

    let currentThreadRow = null;
    let currentObserver = null;

    function getCurrentThreadRow() {

        return document.querySelector(
            '[data-surface*="thread_row0"]'
        );

    }

    //-----------------------------------
    // Observer Health Check
    //-----------------------------------

    function checkObserver() {

        const latestThreadRow = getCurrentThreadRow();

        if (!latestThreadRow)
            return;
        // Same DOM element, no need to reconnect.
        if (latestThreadRow === currentThreadRow)
            return;

        if (currentObserver) {
            currentObserver.disconnect();
        }
        currentThreadRow = latestThreadRow;

        attachObserver(currentThreadRow);

    }

    //-----------------------------------
    // Observer
    //-----------------------------------

    function attachObserver(threadRow) {
        let lastFingerprint = threadRow.innerText.trim();


        currentObserver = new MutationObserver(() => {


            const currentFingerprint = threadRow.innerText.trim();

            if (currentFingerprint === lastFingerprint)
                return;

            lastFingerprint = currentFingerprint;

            //-----------------------------------
            // Ignore our own messages
            //-----------------------------------

            if (currentFingerprint.includes("أنت:")) {
                return;
            }

            //-----------------------------------
            // Incoming Message
            //-----------------------------------

            notify();

            playSound();

        });

        currentObserver.observe(threadRow, {
            childList: true,
            subtree: true,
            characterData: true
        });
    }

    //-----------------------------------
    // Boot
    //-----------------------------------

    initialize();

    setInterval(checkObserver, 2000);

})();