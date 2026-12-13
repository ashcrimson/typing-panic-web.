(function () {
    const input = document.createElement("input");
    input.setAttribute("autocomplete", "off");
    input.setAttribute("autocorrect", "off");
    input.setAttribute("autocapitalize", "off");
    input.setAttribute("spellcheck", "false");
    input.setAttribute("enterkeyhint", "done");
    input.type = "text";
    input.autocapitalize = "characters";
    input.autocomplete = "off";
    input.autocorrect = "off";
    input.spellcheck = false;
    input.setAttribute("inputmode", "text");
    Object.assign(input.style, {
        position: "fixed", left: "50%", bottom: "8px", width: "2px",
        height: "2px", opacity: "0.01", zIndex: "10"
    });
    document.body.appendChild(input);

    function sendKey(key, code) {
    const target = document.body;

    target.dispatchEvent(new KeyboardEvent("keydown", {
        key, code, bubbles: true, cancelable: true
    }));

    target.dispatchEvent(new KeyboardEvent("keyup", {
        key, code, bubbles: true, cancelable: true
    }));
}

    input.addEventListener("input", function () {
        for (const character of input.value) {
            if (/^[a-zA-Z]$/.test(character)) {
                const letter = character.toUpperCase();
                sendKey(letter, `Key${letter}`);
            }
        }
        input.value = "";
    });

    let sendingBackspace = false;

input.addEventListener("keydown", function (event) {

    if (event.key === "Backspace") {

        event.preventDefault();
        event.stopImmediatePropagation();

        if (sendingBackspace) return;

        sendingBackspace = true;

        try {
            sendKey("Backspace", "Backspace");
        } finally {
            sendingBackspace = false;
        }
    }
});

    document.addEventListener("pointerdown", function () {
        const overlay = document.getElementById("boot-overlay");
        if (overlay && !overlay.classList.contains("boot-hidden")) return;

        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass && window.__typingPanicAudioContext) {
            window.__typingPanicAudioContext.resume().catch(() => {});
        }

        input.focus({ preventScroll: true });
    }, { passive: true });

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
        try {
            window.__typingPanicAudioContext = new AudioContextClass();
            window.__typingPanicAudioContext.suspend().catch(() => {});
        } catch (_) {}
    }
})();
