(function () {
"use strict";
var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
var revealables = document.querySelectorAll("[data-reveal]");
if (!("IntersectionObserver" in window) || reduceMotion) {
revealables.forEach(function (el) {
el.classList.add("is-in");
});
} else {
var revealObserver = new IntersectionObserver(
function (entries) {
entries.forEach(function (entry) {
if (entry.isIntersecting) {
entry.target.classList.add("is-in");
revealObserver.unobserve(entry.target);
}
});
},
{ rootMargin: "0px 0px -10% 0px", threshold: 0.08 }
);
revealables.forEach(function (el) {
revealObserver.observe(el);
});
}
var counters = document.querySelectorAll("[data-count]");
function runCount(el) {
var raw = el.getAttribute("data-count") || "0";
var decimals = raw.indexOf(".") > -1 ? raw.split(".")[1].length : 0;
var target = parseFloat(raw) || 0;
function paint(value) {
el.textContent = value.toFixed(decimals);
}
if (reduceMotion || target === 0) {
paint(target);
return;
}
var duration = 900;
var start = null;
function frame(now) {
if (start === null) start = now;
var t = Math.min((now - start) / duration, 1);
var eased = 1 - Math.pow(1 - t, 3);
paint(target * eased);
if (t < 1) requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
}
if (counters.length) {
if (!("IntersectionObserver" in window)) {
counters.forEach(runCount);
} else {
var countObserver = new IntersectionObserver(
function (entries) {
entries.forEach(function (entry) {
if (entry.isIntersecting) {
runCount(entry.target);
countObserver.unobserve(entry.target);
}
});
},
{ threshold: 0.6 }
);
counters.forEach(function (el) {
countObserver.observe(el);
});
}
}
var plans = document.querySelector(".mg-plans");
if (plans) {
var scope = plans.closest("section") || document;
var state = plans.closest("section") || plans;
var buttons = scope.querySelectorAll("[data-billing-btn]");
var status = scope.querySelector("[data-billing-status]");
var amounts = plans.querySelectorAll(".amt");
buttons.forEach(function (button) {
button.addEventListener("click", function () {
var period = button.getAttribute("data-billing-btn");
if (state.getAttribute("data-billing") === period) return;
state.setAttribute("data-billing", period);
buttons.forEach(function (other) {
other.setAttribute("aria-pressed", other === button ? "true" : "false");
});
amounts.forEach(function (amount) {
amount.classList.add("is-swapping");
window.setTimeout(function () {
amount.textContent = amount.getAttribute("data-" + period);
amount.classList.remove("is-swapping");
}, 150);
});
if (status) {
status.textContent =
period === "annual"
? "Showing annual pricing, billed once a year."
: "Showing monthly pricing.";
}
});
});
}
document.querySelectorAll("[data-sub-form]").forEach(function (form) {
form.addEventListener("submit", function (event) {
event.preventDefault();
var input = form.querySelector('input[type="email"]');
var note = form.querySelector("[data-sub-note]");
var value = (input.value || "").trim();
var looksValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
if (!note) return;
if (!looksValid) {
note.textContent = "That address looks incomplete — try again.";
note.classList.remove("is-done");
input.focus();
return;
}
note.textContent = "Subscribed. The next letter goes to " + value + ".";
note.classList.add("is-done");
input.value = "";
});
});
})();
(function () {
"use strict";
document.querySelectorAll('[role="tablist"]').forEach(function (list) {
var tabs = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));
if (!tabs.length) return;
function activate(tab, moveFocus) {
tabs.forEach(function (other) {
var on = other === tab;
other.setAttribute("aria-selected", on ? "true" : "false");
other.setAttribute("tabindex", on ? "0" : "-1");
var panel = document.getElementById(other.getAttribute("aria-controls"));
if (panel) panel.hidden = !on;
});
if (moveFocus) tab.focus();
}
tabs.forEach(function (tab, index) {
tab.addEventListener("click", function () {
activate(tab, false);
});
tab.addEventListener("keydown", function (event) {
var next = null;
if (event.key === "ArrowDown" || event.key === "ArrowRight") {
next = tabs[(index + 1) % tabs.length];
} else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
next = tabs[(index - 1 + tabs.length) % tabs.length];
} else if (event.key === "Home") {
next = tabs[0];
} else if (event.key === "End") {
next = tabs[tabs.length - 1];
}
if (next) {
event.preventDefault();
activate(next, true);
}
});
});
});
document.querySelectorAll(".mg-faq-item").forEach(function (item) {
var button = item.querySelector("button[aria-expanded]");
if (!button) return;
button.addEventListener("click", function () {
var open = item.classList.toggle("is-open");
button.setAttribute("aria-expanded", open ? "true" : "false");
});
});
document.querySelectorAll(".mg-compare").forEach(function (section) {
var buttons = section.querySelectorAll("[data-compare-btn]");
var sameRows = section.querySelectorAll('tbody tr[data-same="true"]');
var status = section.querySelector("[data-compare-status]");
if (!buttons.length) return;
buttons.forEach(function (button) {
button.addEventListener("click", function () {
var mode = button.getAttribute("data-compare-btn");
section.setAttribute("data-filter", mode);
buttons.forEach(function (other) {
other.setAttribute("aria-pressed", other === button ? "true" : "false");
});
if (status) {
status.textContent =
mode === "diff"
? "Showing differences only — " + sameRows.length + " shared rows hidden."
: "Showing all rows.";
}
});
});
});
})();
