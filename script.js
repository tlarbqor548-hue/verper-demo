(function (){
'use strict';
var doc = document;
var root = doc.documentElement;
var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
var header = doc.getElementById('site-header');
var progress = doc.querySelector('.progress');
var ticking = false;
function onScroll(){
var y = window.scrollY || window.pageYOffset;
if (header) header.classList.toggle('is-scrolled',y > 12);
if (progress){
var max = doc.documentElement.scrollHeight - window.innerHeight;
var ratio = max > 0 ? Math.min(Math.max(y / max,0),1) : 0;
progress.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
}
if (navLinks.length) updateActiveNav();
ticking = false;
}
window.addEventListener('scroll',function (){
if (!ticking){
ticking = true;
window.requestAnimationFrame(onScroll);
}
},{passive: true});
window.addEventListener('resize',onScroll,{passive: true});
var toggle = doc.querySelector('.nav-toggle');
var mobileNav = doc.getElementById('mobile-nav');
function setMenu(open){
if (!header || !toggle) return;
header.classList.toggle('is-open',open);
toggle.setAttribute('aria-expanded',String(open));
toggle.setAttribute('aria-label',open ? 'Close menu' : 'Open menu');
if (open) onScroll();
}
if (toggle && header){
toggle.addEventListener('click',function (){
setMenu(!header.classList.contains('is-open'));
});
if (mobileNav){
mobileNav.addEventListener('click',function (event){
if (event.target.closest('a')) setMenu(false);
});
}
doc.addEventListener('click',function (event){
if (!header.classList.contains('is-open')) return;
if (!header.contains(event.target)) setMenu(false);
});
doc.addEventListener('keydown',function (event){
if (event.key === 'Escape' && header.classList.contains('is-open')){
setMenu(false);
toggle.focus();
}
});
window.addEventListener('resize',function (){
if (window.innerWidth > 960) setMenu(false);
},{passive: true});
}
var billingOptions = Array.prototype.slice.call(doc.querySelectorAll('[data-billing-option]'));
var amounts = Array.prototype.slice.call(doc.querySelectorAll('.plan__amount'));
var notes = Array.prototype.slice.call(doc.querySelectorAll('.plan__note'));
var hint = doc.querySelector('[data-billing-hint]');
var status = doc.querySelector('[data-billing-status]');
var billingFrames = new WeakMap();
var HINTS ={
monthly: 'Billed month to month. Switch to annual and two months are on us.',
annual: 'Billed once a year — 20% less than paying monthly.'
};
function easeOutCubic(t){
return 1 - Math.pow(1 - t,3);
}
function rollNumber(el,to){
var from = parseInt(el.textContent.replace(/[^\d]/g,''),10);
if (isNaN(from)) from = to;
if (reduceMotion || from === to){
el.textContent = String(to);
return;
}
var previousFrame = billingFrames.get(el);
if (previousFrame) window.cancelAnimationFrame(previousFrame);
var start = null;
var duration = 460;
function step(now){
if (start === null) start = now;
var progressValue = Math.min((now - start) / duration,1);
var eased = easeOutCubic(progressValue);
el.textContent = String(Math.round(from + (to - from) * eased));
if (progressValue < 1){
billingFrames.set(el,window.requestAnimationFrame(step));
}else{
billingFrames.delete(el);
}
}
billingFrames.set(el,window.requestAnimationFrame(step));
}
function setBilling(mode){
if (mode !== 'monthly' && mode !== 'annual') return;
root.setAttribute('data-billing',mode);
billingOptions.forEach(function (btn){
var isActive = btn.getAttribute('data-billing-option') === mode;
btn.classList.toggle('is-active',isActive);
btn.setAttribute('aria-checked',String(isActive));
});
amounts.forEach(function (el){
var target = parseInt(el.getAttribute('data-' + mode),10);
if (!isNaN(target)) rollNumber(el,target);
});
notes.forEach(function (el){
var text = el.getAttribute('data-' + mode);
if (text) el.textContent = text;
});
if (hint) hint.textContent = HINTS[mode];
if (status){
status.textContent = mode === 'annual'
? 'Showing annual prices, 20 percent off, billed once a year.'
: 'Showing monthly prices, billed month to month.';
}
}
billingOptions.forEach(function (btn){
btn.addEventListener('click',function (){
setBilling(btn.getAttribute('data-billing-option'));
});
btn.addEventListener('keydown',function (event){
if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
event.preventDefault();
var index = billingOptions.indexOf(btn);
var next = billingOptions[(index + 1) % billingOptions.length];
next.focus();
setBilling(next.getAttribute('data-billing-option'));
});
});
var faqItems = Array.prototype.slice.call(doc.querySelectorAll('.faq__item'));
faqItems.forEach(function (item){
var trigger = item.querySelector('.faq__trigger');
if (!trigger) return;
trigger.addEventListener('click',function (){
var willOpen = !item.classList.contains('is-open');
faqItems.forEach(function (other){
var otherTrigger = other.querySelector('.faq__trigger');
other.classList.remove('is-open');
if (otherTrigger) otherTrigger.setAttribute('aria-expanded','false');
});
if (willOpen){
item.classList.add('is-open');
trigger.setAttribute('aria-expanded','true');
}
});
});
var revealEls = Array.prototype.slice.call(doc.querySelectorAll('[data-reveal]'));
if (!('IntersectionObserver' in window) || reduceMotion){
revealEls.forEach(function (el){el.classList.add('is-in');});
}else{
var revealObserver = new IntersectionObserver(function (entries){
entries.forEach(function (entry){
if (!entry.isIntersecting) return;
entry.target.classList.add('is-in');
revealObserver.unobserve(entry.target);
});
},{threshold: 0.1,rootMargin: '0px 0px -6% 0px'});
revealEls.forEach(function (el){revealObserver.observe(el);});
}
var navLinks = Array.prototype.slice.call(doc.querySelectorAll('.nav__link'));
var navSections = navLinks
.map(function (link){
var id = link.getAttribute('href');
return id && id.charAt(0) === '#' ? doc.querySelector(id) : null;
})
.filter(Boolean);
function updateActiveNav(){
var probe = window.innerHeight * 0.42;
var current = '';
navSections.forEach(function (section){
var rect = section.getBoundingClientRect();
if (rect.top <= probe && rect.bottom > probe) current = '#' + section.id;
});
navLinks.forEach(function (link){
link.classList.toggle('is-active',link.getAttribute('href') === current);
});
}
if (finePointer){
var spotlightEls = Array.prototype.slice.call(doc.querySelectorAll('[data-spotlight]'));
spotlightEls.forEach(function (el){
el.addEventListener('pointermove',function (event){
var rect = el.getBoundingClientRect();
el.style.setProperty('--mx',(event.clientX - rect.left).toFixed(1) + 'px');
el.style.setProperty('--my',(event.clientY - rect.top).toFixed(1) + 'px');
});
el.addEventListener('pointerleave',function (){
el.style.removeProperty('--mx');
el.style.removeProperty('--my');
});
});
}
if (finePointer && !reduceMotion){
var magneticEls = Array.prototype.slice.call(doc.querySelectorAll('[data-magnetic]'));
magneticEls.forEach(function (el){
var label = el.querySelector('span');
el.addEventListener('pointermove',function (event){
var rect = el.getBoundingClientRect();
var dx = (event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
var dy = (event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
el.style.transform = 'translate3d(' + (dx * 4).toFixed(2) + 'px,' + (dy * 3).toFixed(2) + 'px,0)';
if (label) label.style.transform = 'translate3d(' + (dx * 3).toFixed(2) + 'px,' + (dy * 2).toFixed(2) + 'px,0)';
});
el.addEventListener('pointerleave',function (){
el.style.transform = '';
if (label) label.style.transform = '';
});
});
}
var glow = doc.querySelector('.cursor-glow');
if (glow && finePointer && !reduceMotion){
var targetX = window.innerWidth / 2;
var targetY = window.innerHeight / 3;
var currentX = targetX;
var currentY = targetY;
var glowActive = false;
var glowLoop = false;
var renderGlow = function (){
currentX += (targetX - currentX) * 0.12;
currentY += (targetY - currentY) * 0.12;
glow.style.transform = 'translate3d(' + currentX.toFixed(1) + 'px,' + currentY.toFixed(1) + 'px,0)';
if (Math.abs(targetX - currentX) > 0.3 || Math.abs(targetY - currentY) > 0.3){
window.requestAnimationFrame(renderGlow);
}else{
glowLoop = false;
}
};
doc.addEventListener('pointermove',function (event){
if (event.pointerType !== 'mouse') return;
targetX = event.clientX;
targetY = event.clientY;
if (!glowActive){
glowActive = true;
currentX = targetX;
currentY = targetY;
glow.classList.add('is-on');
}
if (!glowLoop){
glowLoop = true;
window.requestAnimationFrame(renderGlow);
}
});
doc.addEventListener('pointerout',function (event){
if (event.relatedTarget) return;
glowActive = false;
glow.classList.remove('is-on');
});
}
var yearEl = doc.querySelector('[data-year]');
if (yearEl) yearEl.textContent = String(new Date().getFullYear());
onScroll();
})();