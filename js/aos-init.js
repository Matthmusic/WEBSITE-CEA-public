// Sans aos.js, les éléments data-aos resteraient invisibles (opacity 0 du CSS d'AOS)
if (window.AOS) AOS.init({ duration: 700, easing: 'ease-out-cubic', once: true, offset: 60 }); else document.querySelectorAll('[data-aos]').forEach((el) => el.removeAttribute('data-aos'));
