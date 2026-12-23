// VIP gate for the /vip/ build only. Sits where the Dynatrace JavaScript tag would be, and writes that tag
// (URL in data-tag) only for a VIP. A Regular user never downloads the RUM JavaScript, so nothing can be sent.
// Opt-in mode in the web application is the second lock: data flows only after dtrum.enable().
// disable() alone is not enough: a tag cached from before opt-in mode was on ignores it.
(function () {
  // The one place that decides who is VIP. Demo rule: even last digit = VIP, anything else = Regular.
  // Later: replace with the real rule (CRM segment, tier). Keep it synchronous, or the page load is missed.
  function categoryOf(msisdn) {
    return /[02468]$/.test(msisdn || '') ? 'VIP' : 'Regular';
  }

  var msisdn = new URLSearchParams(location.search).get('msisdn');
  var category = categoryOf(msisdn);
  window.telcoCategory = category;

  if (category !== 'VIP') {
    // Remove the RUM cookies a VIP on the same phone left behind. They sit on a parent domain.
    var host = location.hostname.split('.');
    document.cookie.split('; ').forEach(function (c) {
      var name = c.split('=')[0];
      if (!/^(dtCookie|dtPC|dtSa|dtLatC|rxVisitor|rxvt)/.test(name)) return;
      document.cookie = name + '=; Max-Age=0; path=/';
      for (var i = 0; i < host.length - 1; i++)
        document.cookie = name + '=; Max-Age=0; path=/; domain=' + host.slice(i).join('.');
    });
    return;
  }

  window.telcoVipStart = function () {
    var dt = window.dtrum;
    if (!dt) return;
    var KEY = 'telcoVipUser', last = localStorage.getItem(KEY);
    dt.enable();
    if (last && last !== msisdn) dt.endSession(); // another VIP on the same phone starts a new session
    localStorage.setItem(KEY, msisdn);
    dt.identifyUser(msisdn);
    dt.sendSessionProperties(null, null, { category: category }); // key must exist in the application settings
  };
  // document.write keeps the tag synchronous and ahead of React, like a normal tag in <head>
  document.write('<script src="' + document.currentScript.dataset.tag + '" crossorigin="anonymous"><\/script>' +
    '<script>telcoVipStart()<\/script>');
})();
