/* Thème et mode allégé AVANT le premier affichage (pas d'éclair blanc ni d'animation inutile sur un appareil lent).
   Fichier séparé (et non <script> dans la page) : la politique de sécurité du contenu n'autorise que les scripts
   du serveur. Chargé de façon bloquante dans <head>, il est minuscule. */
(function () {
    var d = document.documentElement, t = "dark", lite = "auto";
    try { if (JSON.parse(localStorage.getItem("ffp.theme")) === "light") t = "light"; lite = JSON.parse(localStorage.getItem("ffp.lite")) || "auto"; } catch (e) {}
    d.dataset.theme = t;
    var n = navigator, c = n.connection || {};
    var slow = (n.deviceMemory && n.deviceMemory <= 2) || (n.hardwareConcurrency && n.hardwareConcurrency <= 2) || c.saveData
        || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
    if (lite === "on" || (lite === "auto" && slow)) d.classList.add("lite");
})();
