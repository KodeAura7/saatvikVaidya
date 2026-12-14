(()=>{'use strict';
  const hi=()=>new URLSearchParams(location.search).get('lang')==='hi',tr=(a,b)=>hi()?b:a;
  const here=()=>location.pathname+location.search+location.hash;
  const safe=p=>typeof p==='string'&&p.startsWith('/')&&!p.startsWith('//')&&!p.includes('\\')?p:here();
  const native=(verb='in',to)=>'/sign'+verb+'-with-chatgpt?return_to='+encodeURIComponent(safe(to));
  const request=async(path,options)=>{const res=await fetch('/api/member'+path,{credentials:'same-origin',cache:'no-store',...options});const data=await res.json();if(!res.ok)throw new Error(data.error||tr('Please try again.','फिर कोशिश करें।'));return data};
  const post=(path,data)=>request(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)});
  let current=null,dialog=null;
  function announce(u){current=u;window.dispatchEvent(new CustomEvent('sv:member',{detail:{user:u}}))}
  async function get(){const res=await request('');current=res.user;return current}
  async function logout(){const u=await get();if(u&&!u.demo){window.top.location.href=native('out');return}await post('/demo-logout',{});announce(null)}
  const close=()=>{if(dialog?.open)dialog.close()};
  function open(to){
    close();dialog=document.createElement('dialog');const d=dialog;
    d.className='sv8-member';d.setAttribute('aria-labelledby','sv8-access-title');
    d.innerHTML='<div class="sv8-member-inner"><button type="button" class="sv8-member-x" aria-label="'+tr('Close','बंद करें')+'">×</button><p class="sv8-member-kicker">SAATVIK VAIDYA · '+tr('MEMBER ACCESS','सदस्य प्रवेश')+'</p><h2 id="sv8-access-title">'+tr('Sign in to Saatvik','सात्विक में लॉगिन करें')+'</h2><p class="sv8-member-sub">'+tr('Use your member account for your learning and practice.','सीखने और प्रैक्टिस के लिए अपने सदस्य खाते का उपयोग करें।')+'</p><a class="sv8-member-native" target="_top">'+tr('Continue with member account','सदस्य खाते से आगे बढ़ें')+'</a><div class="sv8-member-divider"><span>'+tr('Have a demo login?','डेमो लॉगिन है?')+'</span></div><form class="sv8-member-form"><label>'+tr('Demo login ID','डेमो लॉगिन आईडी')+'<input name="login" required maxlength="70" autocapitalize="none" autocomplete="username" spellcheck="false"></label><label>'+tr('Demo password','डेमो पासवर्ड')+'<input name="password" type="password" required maxlength="128" autocomplete="current-password"></label><button type="submit">'+tr('Enter demo workspace','डेमो खोलें')+'</button><p class="sv8-member-help">'+tr('Demo accounts use sample data only. Never enter real patient details.','डेमो में सिर्फ़ उदाहरण डेटा है। असली मरीज़ का विवरण न डालें।')+'</p></form><p class="sv8-member-msg" aria-live="polite"></p></div>';
    const member=d.querySelector('.sv8-member-native'),form=d.querySelector('form'),status=d.querySelector('.sv8-member-msg');member.href=native('in',to);
    document.body.append(d);d.addEventListener('close',()=>{d.remove();if(dialog===d)dialog=null},{once:true});d.showModal();d.querySelector('.sv8-member-x').addEventListener('click',close);d.addEventListener('click',e=>{if(e.target===d)d.close()});
    request('').then(data=>{if(!d.isConnected)return;current=data.user;if(!data.demoAvailable)form.hidden=true;if(current){if(current.demo){status.textContent=tr('Current demo: ','डेमो: ')+current.name}else{form.hidden=true;status.textContent=tr('Signed in: ','लॉगिन: ')+current.name;member.textContent=tr('Return to my workspace','मेरे वर्कस्पेस में वापस जाएं');member.href=safe(to)}}}).catch(()=>{status.textContent=tr('Could not check sign-in status.','लॉगिन स्थिति जाँची नहीं जा सकी।')});
    form.addEventListener('submit',async e=>{e.preventDefault();const btn=form.querySelector('button'),pw=form.elements.password;btn.disabled=true;status.textContent=tr('Signing in…','लॉगिन हो रहा है…');try{const result=await post('/demo-login',{login:form.elements.login.value,password:pw.value});pw.value='';d.close();announce(result.user);if(typeof to==='string'&&safe(to)!==here())location.assign(safe(to))}catch(error){status.textContent=error.message}finally{btn.disabled=false}});
  }
  window.SaatvikMember={open,get,logout,close,get current(){return current}};
  document.addEventListener('click',e=>{const btn=e.target.closest?.('[data-sv-member-login], [data-sv-member-logout]');if(!btn)return;e.preventDefault();if(btn.hasAttribute('data-sv-member-login'))open();else logout().catch(()=>{})});
  // Keep account management available outside a paywall, even when a user
  // moves from one test role to another. Existing store-account links remain.
  async function profileAccess(){
    if(!((new URLSearchParams(location.search)).get('view')==='profile'||location.pathname.replace(/\/$/,'')==='/profile'))return;
    const container=document.querySelector('#portal-app .sx-desk-grid');if(!container)return;
    let panel=container.querySelector('.sv8-profile-access');
    if(!panel){panel=document.createElement('section');panel.className='sx-desk-panel sv8-profile-access';container.prepend(panel)}
    let user=null,fail=false;try{user=await get()}catch{fail=true}panel.replaceChildren();
    const kicker=document.createElement('span');kicker.className='sx-eyebrow';kicker.textContent=tr('WORKSPACE ACCOUNT','वर्कस्पेस खाता');panel.append(kicker);
    const title=document.createElement('h2');title.textContent=user?user.name:tr('Sign in to this workspace','इस वर्कस्पेस में लॉगिन करें');panel.append(title);
    const msg=document.createElement('p');msg.textContent=fail?tr('Could not check account status.','खाते की स्थिति उपलब्ध नहीं है।'):user?.demo?tr('Sample workspace · not a live clinic or paid enrolment.','डेमो वर्कस्पेस · असली क्लिनिक या भुगतान वाला नामांकन नहीं।'):tr('Use the same account for Dr. Talk, courses and Dr. Tool.','डॉ. टॉक, कोर्स और डॉ. टूल के लिए एक ही खाते का उपयोग करें।');panel.append(msg);
    const b=document.createElement('button');b.type='button';b.className='sx-button';b.textContent=user?tr('Sign out','साइन आउट'):tr('Member or demo sign in','सदस्य या डेमो लॉगिन');b.setAttribute(user?'data-sv-member-logout':'data-sv-member-login','');panel.append(b);
  }
  document.addEventListener('DOMContentLoaded',profileAccess,{once:true});window.addEventListener('sv:member',profileAccess);
})();
