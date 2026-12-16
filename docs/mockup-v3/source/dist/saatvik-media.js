/* Curated learning media. Only names, materials, and clips approved for publication belong here. */
(() => {
  'use strict';
  const courses = {
    guru: {name:['Ayurveda Guru','आयुर्वेद गुरु'], count:3, local:true,
      type:['Programme overview','कोर्स परिचय'],
      note:['28 seconds · Silent overview based on the 2023 prospectus. Not class footage.','28 सेकंड · 2023 के प्रॉस्पेक्टस पर आधारित परिचय। यह क्लास की रिकॉर्डिंग नहीं है।']},
    kcv: {name:['Kidney Care Vaidya','किडनी केयर वैद्य'], count:3, yt:'JAZzYH9nHeg',
      type:['AFI course video','AFI कोर्स वीडियो'],
      note:['From the AFI three-day CME page.','AFI के तीन दिन के CME पेज से।']},
    abc: {name:['ABC: AYUSH Business Excellence','ABC: आयुष बिज़नेस एक्सीलेंस'], count:1, yt:'4-rb04E0wi4',
      type:['AFI course video','AFI कोर्स वीडियो'],
      note:['From the AFI business programme page.','AFI के बिज़नेस कोर्स पेज से।']}
  };
  /* Editors only: add a row after verifying attendance, checking the clip for patient
     identifiers, and recording publication consent off-site. Never commit private
     consent evidence, contact details, or originals without permission.
     Row schema: {courseId:'guru'|'kcv'|'abc', displayName:string, batch:number,
       publishPermission:true, attendanceVerified:true, video:'course-files/<slug>.mp4',
       poster:'course-files/<slug>.jpg', captions:[{lang:'hi'|'en',url:'course-files/<slug>.vtt'}],
       title:[English title, Hindi title]}. Removing a row retracts its listing;
     also unpublish the underlying assets when consent is withdrawn. */
  const approvedLearnerReels = [];
  const html = value => String(value).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const lang = value => value==='hi' ? 1 : 0;
  const key='sv-course-preview-autoplay-v1';
  const studioEmail='ayurvedafederation@gmail.com';
  const localFile=(path,ext)=>typeof path==='string'&&/^course-files\/[a-zA-Z0-9_-][a-zA-Z0-9_-]*\.[a-zA-Z0-9]+$/.test(path)&&ext.test(path);
  const supportedCaptions=clip=>(Array.isArray(clip.captions)?clip.captions:[]).filter(tr=>tr&&['hi','en'].includes(tr.lang)&&localFile(tr.url,/\.vtt$/i));
  const approved=clip=>clip&&clip.publishPermission===true&&clip.attendanceVerified===true&&Object.hasOwn(courses,clip.courseId)&&Number.isInteger(clip.batch)&&clip.batch>=1&&clip.batch<=courses[clip.courseId].count&&typeof clip.displayName==='string'&&clip.displayName.trim()&&Array.isArray(clip.title)&&clip.title.length===2&&clip.title.every(t=>typeof t==='string'&&t.trim())&&localFile(clip.video,/\.mp4$/i)&&localFile(clip.poster,/\.(?:jpg|jpeg|webp|png)$/i)&&supportedCaptions(clip).length>0;
  function learnerCard(clip,i){
    const label=i?'प्रतिभागी का अनुभव':'Learner experience', c=courses[clip.courseId], title=html(clip.title[i]);
    const name=html(clip.displayName), batch=(i?'बैच ':'Batch ')+clip.batch;
    const caps=supportedCaptions(clip), chosen=caps.find(tr=>tr.lang===(i?'hi':'en'))||caps[0];
    const tracks=caps.map(tr=>'<track kind="captions" srclang="'+tr.lang+'" label="'+(tr.lang==='hi'?'हिन्दी':'English')+'" src="'+tr.url+'"'+(chosen===tr?' default':'')+'>').join('');
    return '<article class="svm-card svm-learner-card"><div class="svm-stage" data-svm-stage><video data-svm-native controls muted playsinline preload="none" poster="'+clip.poster+'" aria-label="'+label+': '+name+' · '+title+'"><source src="'+clip.video+'" type="video/mp4">'+tracks+'</video></div><div class="svm-card-copy"><span class="svm-kicker">'+label+'</span><h4>'+title+'</h4><p>'+name+' · '+c.name[i]+' · '+batch+'</p></div></article>';
  }
  const tag=(course,i)=> i ? course.count+' बैच पूरे' : course.count+(course.count===1?' batch completed':' batches completed');
  function videoCard(id,i){
    const c=courses[id], t=(a,b)=>i?b:a;
    const slot=c.local
      ? '<video data-svm-native controls muted playsinline preload="none" poster="course-files/guru-poster.jpg" aria-label="'+html(c.name[i]+' · '+c.type[i])+'"><source src="course-files/guru-overview.mp4" type="video/mp4"><track src="course-files/guru-overview.vtt" kind="captions" srclang="en" label="English"></video>'
      : '<button type="button" class="svm-open" data-svm-yt="'+id+'" aria-label="'+html(t('Play via YouTube: ','YouTube पर चलाएँ: ')+c.name[i])+'"><svg aria-hidden="true" viewBox="0 0 360 152"><use href="course-art.svg#art-'+id+'"></use></svg><span class="svm-play" aria-hidden="true">▶</span></button>';
    const link = c.local
      ? '<a href="course-files/guru-overview.mp4">'+t('Open video file','वीडियो फ़ाइल खोलें')+'</a>'
      : '<a href="https://www.youtube.com/watch?v='+c.yt+'" target="_blank" rel="noopener noreferrer">'+t('Open on YouTube','YouTube पर देखें')+'</a>';
    return '<article class="svm-card"><div class="svm-stage" data-svm-stage>'+slot+'</div><div class="svm-card-copy"><span class="svm-kicker">'+c.type[i]+'</span><h4>'+c.name[i]+'</h4><span class="svm-count">'+tag(c,i)+'</span><p>'+c.note[i]+'</p>'+link+'</div></article>';
  }
  function courseSection(options={}){
    const i=lang(options.lang), t=(a,b)=>i?b:a, id=options.courseId||'';
    if(id && !Object.hasOwn(courses,id)) return '';
    const c=courses[id], names=id?c.name[i]:t('Ayurveda Guru, Kidney Care Vaidya or ABC','आयुर्वेद गुरु, किडनी केयर वैद्य या ABC');
    const subject=t('Learner feedback','कोर्स फ़ीडबैक')+(c?' – '+c.name[i]:'');
    const body=t('I attended '+names+'.\nMy course and batch: \nOne thing I learnt or used in practice: \nPlease contact me before publishing my name, words or video.','मैंने '+names+' कोर्स में भाग लिया।\nमेरा कोर्स और बैच: \nमैंने क्या सीखा या अपनी प्रैक्टिस में अपनाया: \nमेरा नाम, फ़ीडबैक या वीडियो प्रकाशित करने से पहले मुझसे अनुमति लें।');
    const mail='mailto:'+studioEmail+'?subject='+encodeURIComponent(subject)+'&amp;body='+encodeURIComponent(body);
    const clips=approvedLearnerReels.filter(x=>approved(x)&&(!id||id===x.courseId));
    const toggle='<label class="svm-toggle"><input type="checkbox" data-svm-autoplay> '+t('Autoplay muted previews','बिना आवाज़ अपने आप चलाएँ')+'</label>';
    const reel = id ? '' : '<div class="svm-subhead"><h3>'+t('Course previews','कोर्स की झलक')+'</h3>'+toggle+'</div><div class="svm-rail" role="region" aria-label="'+t('Course videos','कोर्स वीडियो')+'" tabindex="0">'+Object.keys(courses).map(k=>videoCard(k,i)).join('')+'</div>';
    const testimonials=clips.length?'<div class="svm-subhead"><h3>'+t('From our course participants','कोर्स के प्रतिभागियों से सुनें')+'</h3>'+(id?toggle:'')+'</div><div class="svm-rail svm-voices" role="region" aria-label="'+t('Learner testimonial reels','प्रतिभागियों के अनुभव वीडियो')+'" tabindex="0">'+clips.map(x=>learnerCard(x,i)).join('')+'</div>':'';
    const invitation=(clips.length?'':t('No learner testimonials have been published here yet. ','अभी यहाँ किसी प्रतिभागी का फ़ीडबैक प्रकाशित नहीं हुआ है। '))+t('Attended '+names+'? Share one thing you took back to your clinic.','क्या आपने '+names+' में भाग लिया था? बताइए, आपने अपने क्लिनिक में क्या अपनाया।');
    const experience='<div class="svm-feedback"><div class="svm-feedback-copy"><span class="svm-kicker">'+t('Learner voices','सीखने वालों की राय')+'</span><h3>'+t('What changed in your practice?','आपकी प्रैक्टिस में क्या बदला?')+'</h3><p>'+invitation+'</p><details><summary>'+t('How feedback is published','फ़ीडबैक कैसे प्रकाशित होगा')+'</summary><p>'+t('Email your course and batch with a short note or video link. Do not send patient details. The team will confirm participation and ask permission before publishing your name, quote or clip.','अपने कोर्स और बैच के साथ अनुभव या वीडियो लिंक ईमेल करें। मरीज़ की निजी जानकारी न भेजें। नाम, राय या वीडियो प्रकाशित करने से पहले टीम आपके बैच की पुष्टि करेगी और आपकी अनुमति लेगी।')+'</p></details></div><a class="svm-share" href="'+mail+'">'+t('Email your feedback','अपना फ़ीडबैक ईमेल करें')+'</a></div>';
    return '<section class="svm-section" data-svm-section data-svm-lang="'+(i?'hi':'en')+'"><h2>'+t('Past batches & feedback','पिछले बैच और फ़ीडबैक')+'</h2>'+reel+testimonials+experience+'</section>';
  }
  const scopes=new WeakMap();
  let releasePrior=()=>{}, activeController=null;
  function bind(root=document){
    if(!root || !root.querySelectorAll) return;
    const section=root.matches?.('[data-svm-section]')?root:root.querySelector('[data-svm-section]');
    if(!section || scopes.has(section)) return;
    releasePrior(); const cleanup=[];
    function on(target,event,fn,options){if(!target?.addEventListener)return;target.addEventListener(event,fn,options);cleanup.push(()=>target.removeEventListener(event,fn,options));}
    const hi=section.dataset.svmLang==='hi', t=(a,b)=>hi?b:a;
    const check=section.querySelector('[data-svm-autoplay]'), native=[...section.querySelectorAll('[data-svm-native]')];
    if(!native.length && !section.querySelector('[data-svm-yt]')) return;
    let optOut=false;
    try{optOut=localStorage.getItem(key)==='off';}catch(_){}
    const motion=typeof window.matchMedia==='function'?window.matchMedia('(prefers-reduced-motion: reduce)'):null;
    const connection=navigator.connection || navigator.mozConnection || navigator.webkitConnection || null;
    const io=typeof window.IntersectionObserver==='function';
    const guard=()=>!io || !!motion?.matches || !!connection?.saveData || /^(slow-2g|2g|3g)$/.test(connection?.effectiveType||'') || (connection?.downlink>0 && connection.downlink<=1.5);
    const ratios=new Map(), blocked=new Set(), internal=new WeakSet();
    let currentFrame=null, frameButton=null, frameStage=null, observer=null, keyboardActivatedFrame=false, manual=null;
    function syncToggle(){if(!check)return;check.disabled=guard();check.checked=!guard()&&!optOut;check.closest('label').title=guard()?t('Autoplay is disabled for your motion, data or browser settings.','आपकी मोशन, डेटा या ब्राउज़र सेटिंग के कारण ऑटोप्ले बंद है।'):''}
    function quietlyPause(v){if(v.paused)return;internal.add(v);v.pause()}
    function removeFrame(restoreFocus=false){if(!currentFrame)return;currentFrame.remove();currentFrame=null;const b=frameButton;if(b)b.hidden=false;frameButton=null;frameStage=null;keyboardActivatedFrame=false;if(restoreFocus && b)b.focus({preventScroll:true})}
    function choose(){const best=(!document.hidden&&!guard()&&!optOut&&!currentFrame&&!manual)?native.filter(v=>!blocked.has(v)&&!v.ended&&(ratios.get(v)||0)>=.6).sort((a,b)=>ratios.get(b)-ratios.get(a))[0]:null;
      native.forEach(v=>{if(v!==best && (v!==manual||document.hidden||(io&&(ratios.get(v)||0)<.6)))quietlyPause(v)});
      if(best && best.paused){best.muted=true;try{const p=best.play();if(p?.catch)p.catch(()=>{blocked.add(best)})}catch(_){blocked.add(best)}}
    }
    function refresh(){syncToggle();choose()}
    on(check,'change',()=>{optOut=!check.checked;try{localStorage.setItem(key,optOut?'off':'on')}catch(_){} if(!optOut)blocked.clear();refresh()});
    native.forEach(v=>{
      on(v,'pause',()=>{if(internal.has(v)){internal.delete(v);return}if(!v.ended)blocked.add(v);if(manual===v)manual=null});
      on(v,'ended',()=>{blocked.add(v);if(manual===v)manual=null});
      on(v,'play',()=>{if(currentFrame)removeFrame();if(v!==manual && (blocked.has(v)||optOut||guard()))manual=v;native.forEach(x=>{if(x!==v)quietlyPause(x)})});
    });
    section.querySelectorAll('[data-svm-yt]').forEach(b=>{
      const c=courses[b.dataset.svmYt];
      if(!c?.yt) return;
      on(b,'click',e=>{removeFrame();manual=null;native.forEach(quietlyPause);const f=document.createElement('iframe');
        f.title=c.name[hi?1:0]+' · YouTube';f.referrerPolicy='strict-origin-when-cross-origin';f.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';f.allowFullscreen=true;
        f.src='https://www.youtube-nocookie.com/embed/'+c.yt+'?autoplay=1&playsinline=1';b.hidden=true;
        currentFrame=f;frameButton=b;frameStage=b.parentElement;keyboardActivatedFrame=e.detail===0;frameStage.appendChild(f);f.focus({preventScroll:true});
      });
    });
    function clearPlaying(){native.forEach(quietlyPause);manual=null;removeFrame(keyboardActivatedFrame&&document.activeElement===currentFrame)}
    if(io){
      observer=new window.IntersectionObserver(entries=>{
        entries.forEach(e=>{const r=e.isIntersecting?e.intersectionRatio:0, el=e.target;
          if(el.matches('[data-svm-native]')){ratios.set(el,r);if(r<.6 && manual===el)manual=null}
          if(frameStage===el && r<.1 && !document.fullscreenElement)removeFrame(keyboardActivatedFrame&&document.activeElement===currentFrame);
        });choose()
      },{threshold:[0,.1,.59,.6,.75,.9,1]});
      native.forEach(v=>observer.observe(v));section.querySelectorAll('[data-svm-stage]').forEach(s=>observer.observe(s));cleanup.push(()=>observer.disconnect());
    }
    on(document,'visibilitychange',()=>{if(document.hidden)clearPlaying();else choose()});
    on(window,'pagehide',clearPlaying);on(motion,'change',refresh);on(connection,'change',refresh);syncToggle();
    const release=()=>{cleanup.splice(0).forEach(f=>f());clearPlaying();scopes.delete(section);if(activeController===release){releasePrior=()=>{};activeController=null}};
    scopes.set(section,release);activeController=release;releasePrior=release;
  }
  window.SaatvikMedia={courseSection,bind};
})();
