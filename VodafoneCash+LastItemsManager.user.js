// ==UserScript==
// @name         Vodafone Cash + Advanced Last Items Manager for Foodics
// @namespace    http://tampermonkey.net/
// @version      6.2
// @description  تأكيد فودافون كاش + إدارة احترافية لـ Last Items بقوائم جاهزة وإضافة وحذف متقدم
// @author       Omar Saber
// @match        https://console.foodics.com/*
// @grant        GM_xmlhttpRequest
// @updateURL    https://raw.githubusercontent.com/OmarSaber652/Violent-Monkey-Script/master/VodafoneCash+LastItemsManager.user.js
// @downloadURL  https://raw.githubusercontent.com/OmarSaber652/Violent-Monkey-Script/master/VodafoneCash+LastItemsManager.user.js
// ==/UserScript==

(function () {
    'use strict';

    /////////////////////////////////////////////////////////////
    //                      Configuration
    /////////////////////////////////////////////////////////////

    // يحتوي على جميع مجموعات Last Items والأصناف التابعة لها.
    let predefinedLastItems = {};

    // رابط Google Apps Script المسؤول عن مزامنة Last Items بين الأجهزة.
    const GOOGLE_SCRIPT_URL =
        'https://script.google.com/macros/s/AKfycbzmgYKqlJnHIXFs7pp0UvNh1fh93Hm0XlpvMk_3L5tFr7kyM5cwYuK90EjEAa5rqbClXw/exec';

    // رابط Google Apps Script المسؤول عن تحميل Dictionary من Google Sheets.
    const DICTIONARY_URL =
        'https://script.google.com/macros/s/AKfycbwOVV40Ymn-E1RmLJAVKhDeKy8NT-b3p6OJ1qeDh0TECALA5BlZWnxnj9QMu_AoFhsE/exec';


    //////////////////////////////////////////////////////////////
    //                      Google Sync
    //////////////////////////////////////////////////////////////

    // يحفظ المجموعات المختارة في Google Sheet لمزامنة جميع الأجهزة.
    async function savePresetsToGoogle(presets) {

        return new Promise((resolve) => {

            GM_xmlhttpRequest({

                method: 'POST',

                url: GOOGLE_SCRIPT_URL,

                headers: {
                    'Content-Type': 'application/json'
                },

                data: JSON.stringify(presets),

                onload: function (response) {

                    console.log(
                        'Google Save Success:',
                        response.responseText
                    );

                    resolve(true);
                },

                onerror: function (error) {

                    console.error(
                        'Google Save Error:',
                        error
                    );

                    resolve(false);
                }

            });

        });

    }

    // يحمل المجموعات النشطة من Google Sheet ويحدث lastItems محليًا.
    async function loadPresetsFromGoogle() {

        return new Promise((resolve) => {

            GM_xmlhttpRequest({

                method: 'GET',

                url: GOOGLE_SCRIPT_URL,

                onload: function (response) {

                    try {

                        const data =
                            JSON.parse(response.responseText);

                        localStorage.setItem(
                            'lastPresets',
                            JSON.stringify(data)
                        );

                        let syncedItems = [];

                        data.forEach(preset => {

                            if (predefinedLastItems[preset]) {

                                syncedItems.push(
                                    ...predefinedLastItems[preset]
                                );

                            }

                        });

                        syncedItems = [...new Set(syncedItems)];

                        localStorage.setItem(
                            'lastItems',
                            JSON.stringify(syncedItems)
                        );

                        resolve(data);

                    } catch {

                        resolve([]);
                    }

                },

                onerror: function (error) {

                    console.error(
                        'Google Load Error:',
                        error
                    );

                    resolve([]);
                }

            });

        });

    }

    // يحمل Dictionary الخاص بالأصناف من Google Sheet عند تشغيل السكريبت.
    async function loadDictionary() {

        return new Promise((resolve) => {

            GM_xmlhttpRequest({

                method: 'GET',

                url: DICTIONARY_URL,

                onload: function (response) {

                    try {

                        predefinedLastItems = JSON.parse(response.responseText);

                        localStorage.setItem(
                            "dictionary",
                            JSON.stringify(predefinedLastItems)
                        );

                        console.log("Dictionary Saved");

                        console.log("Dictionary Loaded", predefinedLastItems);

                        resolve(true);

                    } catch (e) {

                        console.error("Dictionary Parse Error", e);

                        resolve(false);

                    }

                },

                onerror: function (error) {

                    console.error("Dictionary Load Error", error);

                    resolve(false);

                }

            });

        });

    }


    //////////////////////////////////////////////////////////////
    //                      Foodics Buttons
    //////////////////////////////////////////////////////////////

    // ينشئ زر تأكيد الطلب ويبدأ التحقق من Last Items قبل إرسال الأوردر.
    function createVodafoneCashButton() {
        const originalSubmit = document.getElementById('order.submit');
        if (!originalSubmit || document.getElementById('vodafoneCashConfirmBtn')) return;

        originalSubmit.style.display = 'none';

        const confirmBtn = document.createElement('button');
        confirmBtn.id = 'vodafoneCashConfirmBtn';
        confirmBtn.textContent = 'تأكيد الطلب';
        confirmBtn.className = 'custom-button';

        originalSubmit.parentNode.insertBefore(confirmBtn, originalSubmit);

        confirmBtn.addEventListener('click', async () => {
            const hasLastItem = await checkLastItemsInOrder();

            if (hasLastItem) {
                openLastItemConfirmation(async (continueOrder) => {
                    if (!continueOrder) return;
                    proceedWithVodafoneCheck(originalSubmit);
                });

                return;
            }

            proceedWithVodafoneCheck(originalSubmit);
        });
    }

    // يكمل عملية تأكيد الطلب بعد التحقق من Last Items وفودافون كاش.
    function proceedWithVodafoneCheck(originalSubmit) {
        openVodafoneCashPopup(async (confirmed) => {
            const noteField = document.getElementById('form_field_ملاحظات_الفاتورة');

            if (!noteField) {
                createWarningPopup('⚠️ لم يتم العثور على حقل الملاحظات!');
                return;
            }

            if (confirmed) {
                const text = "تم الدفع فودافون كاش";

                if (!noteField.value.includes(text)) {
                    await setNote(noteField, text);
                }
            }

            originalSubmit.disabled = false;
            originalSubmit.click();
        });
    }

    // ينشئ زر إدارة Last Items داخل صفحة Foodics.
    function createLastItemsButton() {
        const vodafoneBtn = document.getElementById('vodafoneCashConfirmBtn');
        if (!vodafoneBtn || document.getElementById('lastItemsBtn')) return;

        const lastBtn = document.createElement('button');
        lastBtn.id = 'lastItemsBtn';
        lastBtn.textContent = 'إدارة Last Items';
        lastBtn.className = 'custom-button';

        vodafoneBtn.insertAdjacentElement('afterend', lastBtn);

        lastBtn.addEventListener('click', manageLastItems);
    }

    // تصميم الأزرار المضافة داخل صفحة Foodics.
    const style = document.createElement('style');

    style.innerHTML = `
    .custom-button {
        background-color: #0066ff;
        color: white;
        font-size: 16px;
        padding: 12px 24px;
        border: none;
        border-radius: 8px;
        box-shadow: 0 4px 6px rgba(0,0,0,0.1);
        cursor: pointer;
        margin-top: 12px;
        font-weight: 600;
        transition: background-color 0.3s, transform 0.2s;
    }

    .custom-button:hover {
        background-color: #0052cc;
        transform: translateY(-2px);
    }

    .custom-button:active {
        background-color: #0041a8;
        transform: translateY(0);
    }
`;

    document.head.appendChild(style);


    //////////////////////////////////////////////////////////////
    //                      Last Items
    //////////////////////////////////////////////////////////////

    // يوحد تنسيق النصوص لضمان المقارنة الصحيحة بين أسماء الأصناف.
    function normalizeText(text) {

        return String(text)
            .trim()
            .replace(/\s+/g, ' ')
            .toLowerCase();

    }

    // يقرأ جميع الأصناف الموجودة في الأوردر الحالي.
    async function getOrderItems() {
        const itemsElements = document.querySelectorAll(
            '.py-4 .cursor-pointer .flex.justify-between .truncate .truncate label .font-semibold'
        );

        return Array.from(itemsElements).map(el => el.textContent.trim());
    }

    // يتحقق إذا كان الأوردر يحتوي على أي صنف من أصناف Last Items.
    async function checkLastItemsInOrder() {
        const orderItems = await getOrderItems();

        const additionItemsElements = document.querySelectorAll('.truncate.me-2');

        const additionItems = Array.from(additionItemsElements)
            .map(el => el.textContent.trim())
            .filter(Boolean);

        const lastItems = JSON.parse(localStorage.getItem('lastItems') || '[]');

        const allItems = [...orderItems, ...additionItems];

        return allItems.some(orderItem => {

            const normalizedOrderItem = normalizeText(orderItem);

            return lastItems.some(lastItem =>
                normalizedOrderItem === normalizeText(lastItem)
            );

        });
    }

    // يعرض نافذة إدارة المجموعات النشطة الخاصة بـ Last Items.
    async function manageLastItems() {

        const activePresets =
            JSON.parse(
                localStorage.getItem('lastPresets') || '[]'
            );

        const presetCheckboxes = Object.keys(predefinedLastItems)
            .map(preset => {

                const isActive =
                    activePresets.includes(preset);

                return `
                <label style="
                    display:block;
                    text-align:right;
                    margin:6px 0;
                ">
                    <input
                        type="checkbox"
                        class="managePresetCheckbox"
                        value="${preset}"
                        ${isActive ? 'checked' : ''}
                    >
                    ${preset}
                </label>
            `;
            })
            .join('');

        const div = document.createElement('div');

        div.innerHTML = popupTemplate('⚙️ إدارة Last Items', `
        <div style="width:100%; text-align:center;">

            <div style="
                width:90%;
                margin:auto;
                max-height:300px;
                overflow:auto;
                border:1px solid #ddd;
                border-radius:8px;
                padding:10px;
                text-align:right;
            ">
                ${presetCheckboxes}
            </div>

            <br>

            <button
                id="saveManageLastItems"
                style="background:#3498db;color:white;"
            >
                💾 حفظ التغييرات
            </button>

            <br><br>

            <button
                id="deleteAllLastItems"
                style="background:#e74c3c;color:white;"
            >
                🔥 حذف الكل
            </button>

        </div>
    `);

        document.body.appendChild(div);

        div.querySelector('#popupClose').onclick = () => div.remove();

        // حفظ التغييرات
        div.querySelector('#saveManageLastItems').onclick = async () => {

            let updatedItems = [];

            const selectedPresets = Array.from(
                div.querySelectorAll('.managePresetCheckbox:checked')
            ).map(cb => cb.value);

            localStorage.setItem(
                'lastPresets',
                JSON.stringify(selectedPresets)
            );

            savePresetsToGoogle(selectedPresets);


            selectedPresets.forEach(preset => {

                if (predefinedLastItems[preset]) {

                    updatedItems.push(
                        ...predefinedLastItems[preset].map(normalizeText)
                    );

                }

            });

            updatedItems = [...new Set(updatedItems)];

            localStorage.setItem(
                'lastItems',
                JSON.stringify(updatedItems)
            );

            div.remove();

            createWarningPopup(
                '✅ تم حفظ التغييرات بنجاح.'
            );
        };

        // حذف الكل
        div.querySelector('#deleteAllLastItems').onclick = async () => {

            if (!confirm(
                'هل أنت متأكد من حذف جميع Last Items؟'
            )) {
                return;
            }

            localStorage.removeItem('lastItems');
            localStorage.removeItem('lastPresets');

            await savePresetsToGoogle([]);

            div.remove();

            createWarningPopup(
                '✅ تم حذف جميع العناصر.'
            );
        };
    }

    // يعيد تعيين Last Items تلقائيًا مرة واحدة يوميًا بعد الساعة الرابعة صباحًا.

    async function autoResetLastItemsAt4AM() {

        const now = new Date();
        const currentHour = now.getHours();

        const today = now.toLocaleDateString();

        const lastResetDate =
            localStorage.getItem('lastResetDate');

        // لا ننفذ Reset قبل الساعة 4 صباحًا
        if (currentHour < 4) return;

        // الجهاز نفذ أو تحقق من Reset اليوم بالفعل
        if (lastResetDate === today) return;

        // نطلب من Google Apps Script تنفيذ Reset مركزي
        GM_xmlhttpRequest({

            method: 'POST',

            url: GOOGLE_SCRIPT_URL,

            headers: {
                'Content-Type': 'application/json'
            },

            data: JSON.stringify({
                action: "reset"
            }),

            onload: function (response) {

                try {

                    const result =
                        JSON.parse(response.responseText);

                    if (!result.success) {
                        console.error(
                            "Auto Reset Failed:",
                            result
                        );
                        return;
                    }

                    // نمسح البيانات المحلية فقط إذا السيرفر
                    // أكد أن هذا الجهاز نفذ Reset فعليًا
                    if (result.reset === true) {

                        localStorage.removeItem('lastItems');
                        localStorage.removeItem('lastPresets');

                        console.log(
                            "Central Auto Reset Executed"
                        );

                    } else {

                        console.log(
                            "Reset Already Completed Today"
                        );

                    }

                    // تسجيل أن الجهاز تحقق من Reset اليوم
                    localStorage.setItem(
                        'lastResetDate',
                        today
                    );

                } catch (error) {

                    console.error(
                        "Auto Reset Response Error:",
                        error
                    );

                }

            },

            onerror: function (error) {

                console.error(
                    "Auto Reset Connection Error:",
                    error
                );

            }

        });

    }



    //////////////////////////////////////////////////////////////
    //                      Popups
    //////////////////////////////////////////////////////////////

    // ينشئ القالب الأساسي المستخدم في جميع النوافذ المنبثقة.
    function popupTemplate(title, content, width = '450px') {
        return `
    <style>
        #popupOverlay {
            position: fixed;
            top: 0; left: 0; right: 0; bottom: 0;
            background-color: rgba(0,0,0,0.4);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 999999;
        }

        #popupBox {
            background: white;
            padding: 30px;
            border-radius: 20px;
            width: ${width};
            text-align: center;
            position: relative;
            box-shadow: 0 10px 30px rgba(0,0,0,0.2);
        }

        #popupTitle {
            font-size: 22px;
            font-weight: bold;
            margin-bottom: 20px;
            color: #333;
        }

        #popupClose {
            position: absolute;
            top: 10px;
            right: 10px;
            background: #ff4d4d;
            border: none;
            color: white;
            width: 30px;
            height: 30px;
            border-radius: 50%;
            cursor: pointer;
        }

        button {
            padding: 10px 20px;
            border: none;
            border-radius: 8px;
            font-weight: bold;
            cursor: pointer;
            font-size: 16px;
            margin: 5px;
        }

        select, textarea {
            font-size: 16px;
        }
    </style>

    <div id="popupOverlay">
        <div id="popupBox">
            <button id="popupClose">×</button>
            <div id="popupTitle">${title}</div>
            ${content}
        </div>
    </div>`;
    }

    // يعرض نافذة تأكيد الدفع بفودافون كاش.
    function openVodafoneCashPopup(onDecision) {
        const div = document.createElement('div');

        div.innerHTML = popupTemplate('تأكيد فودافون كاش', `
        <div style="display:flex; justify-content:center; gap:40px;">
            <button id="cancelPayment" style="background:#e74c3c; color:white;">لا</button>
            <button id="confirmPayment" style="background:#2ecc71; color:white;">نعم</button>
        </div>
    `, '400px');

        document.body.appendChild(div);

        div.querySelector('#popupClose').onclick = () => div.remove();

        div.querySelector('#cancelPayment').onclick = () => {
            div.remove();
            onDecision(false);
        };

        div.querySelector('#confirmPayment').onclick = () => {
            div.remove();
            onDecision(true);
        };
    }

    // يعرض نافذة تحذير عند وجود Last Item داخل الأوردر.
    function openLastItemConfirmation(onDecision) {
        const div = document.createElement('div');

        div.innerHTML = popupTemplate('⚠️ تنبيه Last Items', `
        <div style="font-size:18px; margin-bottom:20px;">
            هل أنت متأكد؟ الأصناف تحتوي على منتج Last Item
        </div>

        <div style="display:flex; justify-content:center; gap:30px;">
            <button id="cancelLastItem" style="background:#e74c3c; color:white;">لا</button>
            <button id="confirmLastItem" style="background:#2ecc71; color:white;">نعم</button>
        </div>
    `);

        document.body.appendChild(div);

        div.querySelector('#popupClose').onclick = () => div.remove();

        div.querySelector('#cancelLastItem').onclick = () => {
            div.remove();
            onDecision(false);
        };

        div.querySelector('#confirmLastItem').onclick = () => {
            div.remove();
            onDecision(true);
        };
    }

    // يعرض نافذة تنبيه عامة للمستخدم.
    function createWarningPopup(message) {
        const div = document.createElement('div');

        div.innerHTML = popupTemplate('⚠️ تنبيه', `
        <div style="font-size:18px; font-weight:bold; color:#333;">
            ${message}
        </div>

        <br>

        <button id="okBtn" style="background:#3498db; color:white;">
            حسناً
        </button>
    `);

        document.body.appendChild(div);

        div.querySelector('#popupClose').onclick = () => div.remove();
        div.querySelector('#okBtn').onclick = () => div.remove();
    }


    //////////////////////////////////////////////////////////////
    //                      Utilities
    //////////////////////////////////////////////////////////////

    // يضيف ملاحظة إلى حقل ملاحظات الفاتورة داخل Foodics.
    async function setNote(field, text) {
        const setter = Object.getOwnPropertyDescriptor(
            window.HTMLTextAreaElement.prototype,
            'value'
        ).set;

        setter.call(
            field,
            field.value + (field.value ? '\n' : '') + text
        );

        field.dispatchEvent(
            new Event('input', { bubbles: true })
        );
    }


    //////////////////////////////////////////////////////////////
    //                      Startup
    //////////////////////////////////////////////////////////////

    // تحميل Dictionary عند تشغيل السكريبت لأول مرة.
    loadDictionary();

    // إعادة تعيين Last Items تلقائيًا بعد الساعة الرابعة صباحًا.
    autoResetLastItemsAt4AM();

    // فحص وقت إعادة التعيين كل دقيقة.
    setInterval(autoResetLastItemsAt4AM, 60000);

    // مزامنة Last Items بين جميع الأجهزة كل 5 ثوانٍ.
    setInterval(async () => {

        const presets =
            await loadPresetsFromGoogle();

        localStorage.setItem(
            'lastPresets',
            JSON.stringify(presets)
        );

    }, 5000);



    // مراقبة تغييرات الصفحة لإضافة الأزرار عند ظهور واجهة Foodics.
    const observer = new MutationObserver(() => {
        createVodafoneCashButton();
        createLastItemsButton();
    });
    // بدء مراقبة الصفحة.
    observer.observe(document.body, {
        childList: true,
        subtree: true
    });

})();
