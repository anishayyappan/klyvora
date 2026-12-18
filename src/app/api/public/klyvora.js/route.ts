import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const workspaceId = req.nextUrl.searchParams.get("w") || "";
  const origin = req.nextUrl.origin;

  let activeForm = null;
  if (workspaceId) {
    activeForm = await prisma.signupForm.findFirst({
      where: { workspaceId, status: "ACTIVE", formType: "POPUP" },
      orderBy: { updatedAt: "desc" },
    });
  }

  const formJson = activeForm
    ? JSON.stringify({
        id: activeForm.id,
        headline: activeForm.headline,
        subheadline: activeForm.subheadline,
        buttonText: activeForm.buttonText,
        successMessage: activeForm.successMessage,
        accentColor: activeForm.accentColor,
        delayMs: activeForm.triggerDelaySec * 1000,
      })
    : "null";

  const script = `(function(){
  var ORIGIN = ${JSON.stringify(origin)};
  var FORM = ${formJson};
  window.klyvora = window.klyvora || {
    identify: function(email){ try { localStorage.setItem('klv_email', email); } catch(e){} },
    track: function(eventType, props, apiKey){
      if(!apiKey) return;
      var email = (props && props.email) || (function(){ try{return localStorage.getItem('klv_email');}catch(e){return null;} })();
      fetch(ORIGIN + '/api/events/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + apiKey },
        body: JSON.stringify({
          eventType: eventType,
          email: email || undefined,
          source: 'storefront_js',
          idempotencyKey: 'js_' + eventType + '_' + Date.now() + '_' + Math.random().toString(36).slice(2,7),
          properties: props || {}
        })
      }).catch(function(){});
    }
  };
  if (FORM && !sessionStorage.getItem('klv_dismissed_' + FORM.id)) {
    setTimeout(function(){
      if (document.getElementById('klyvora-popup-overlay')) return;
      var ov = document.createElement('div');
      ov.id = 'klyvora-popup-overlay';
      ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.55);z-index:999999;display:flex;align-items:center;justify-content:center;padding:16px;font-family:sans-serif;';
      var box = document.createElement('div');
      box.style.cssText = 'background:#fff;border-radius:14px;max-width:400px;width:100%;padding:28px;position:relative;box-shadow:0 20px 40px rgba(0,0,0,0.2);';
      box.innerHTML = '<button id="klv-close" style="position:absolute;top:12px;right:14px;border:none;background:none;font-size:20px;cursor:pointer;color:#64748b;">&times;</button>' +
        '<h3 style="margin:0 0 8px;font-size:20px;color:#0f172a;"></h3>' +
        '<p style="margin:0 0 16px;font-size:14px;color:#475569;"></p>' +
        '<form id="klv-form" style="display:flex;flex-direction:column;gap:10px;">' +
        '<input id="klv-email" type="email" required placeholder="Enter your email" style="padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px;" />' +
        '<button type="submit" style="padding:11px;border:none;border-radius:8px;color:#fff;font-weight:600;font-size:14px;cursor:pointer;"></button>' +
        '</form><div id="klv-msg" style="margin-top:10px;font-size:13px;color:#059669;display:none;"></div>';
      box.querySelector('h3').textContent = FORM.headline;
      box.querySelector('p').textContent = FORM.subheadline || '';
      var btn = box.querySelector('button[type="submit"]');
      btn.textContent = FORM.buttonText;
      btn.style.background = FORM.accentColor || '#00337C';
      ov.appendChild(box);
      document.body.appendChild(ov);
      box.querySelector('#klv-close').onclick = function(){ sessionStorage.setItem('klv_dismissed_' + FORM.id, '1'); ov.remove(); };
      box.querySelector('#klv-form').onsubmit = function(e){
        e.preventDefault();
        var em = box.querySelector('#klv-email').value;
        fetch(ORIGIN + '/api/public/forms/' + FORM.id + '/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: em })
        }).then(function(r){ return r.json(); }).then(function(d){
          window.klyvora.identify(em);
          box.querySelector('#klv-form').style.display = 'none';
          var m = box.querySelector('#klv-msg');
          m.textContent = d.message || FORM.successMessage;
          m.style.display = 'block';
          setTimeout(function(){ ov.remove(); }, 2200);
        });
      };
    }, FORM.delayMs || 3000);
  }
})();`;

  return new NextResponse(script, {
    status: 200,
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=60",
    },
  });
}
