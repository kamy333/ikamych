;(() => {
    'use strict';
    const catalog = document.getElementById('games-grid');
    const game = window.ikamyGameConfig?.game;
    if ((!catalog && !game) || document.getElementById('ik-fav-content') || window.top !== window.self) return;

    const guestKey = 'ikamy.games.favorites.guest.v1';
    const syncKey = 'ikamy.games.favorites.changed';
    const endpoint = '/jeux/favoris.php';
    const group = new URLSearchParams(location.search).get('groupe');
    const suffix = /^[1-9]\d{0,9}$/.test(group || '') ? '?groupe=' + group : '';
    const lang = () => window.gameLanguage?.current || document.querySelector('.ikamy-games')?.lang || document.documentElement.lang;
    const tr = (fr, en, pt) => ({en, 'pt-BR':pt})[lang()] || fr;
    const words = () => ({
        title:tr('Mes favoris','My favorites','Meus favoritos'),
        chip:tr('Favoris','Favorites','Favoritos'),
        filter:tr('Afficher uniquement mes favoris','Show only my favorites','Mostrar apenas meus favoritos'),
        manage:tr('Gérer mes favoris','Manage my favorites','Gerenciar meus favoritos'),
        manageLabel:tr('Gérer','Manage','Gerenciar'),
        add:tr('Ajouter aux favoris','Add to favorites','Adicionar aos favoritos'),
        remove:tr('Retirer des favoris','Remove from favorites','Remover dos favoritos'),
        added:tr('Ajouté aux favoris','Added to favorites','Adicionado aos favoritos'),
        removed:tr('Retiré des favoris','Removed from favorites','Removido dos favoritos'),
        edit:tr('Organiser','Organize','Organizar'),
        finish:tr('Terminé','Done','Concluir'),
        up:tr('Monter','Move up','Mover para cima'),
        down:tr('Descendre','Move down','Mover para baixo'),
        drag:tr('Déplacer','Move','Mover'),
        sort:tr('Glisse un jeu ou utilise les flèches.','Drag a game or use the arrows.','Arraste um jogo ou use as setas.'),
        guest:tr('Invité · ce navigateur','Guest · this browser','Visitante · neste navegador'),
        empty:tr('Tes jeux préférés à portée de main','Keep your favorites handy','Seus jogos favoritos sempre à mão'),
        hint:tr('Choisis l’étoile sur un jeu pour le retrouver ici.','Select the star on a game to find it here.','Selecione a estrela de um jogo para encontrá-lo aqui.'),
        library:tr('Tous les jeux','All games','Todos os jogos'),
        now:tr('Jeu actuel','Current game','Jogo atual'),
        close:tr('Fermer','Close','Fechar'),
        retry:tr('Réessayer','Retry','Tentar novamente'),
        loading:tr('Chargement…','Loading…','Carregando…'),
        failed:tr('Favoris indisponibles.','Favorites unavailable.','Favoritos indisponíveis.'),
        saveError:tr('Modification non enregistrée. Réessaie.','Change not saved. Try again.','Alteração não salva. Tente novamente.'),
        changed:tr('La liste a changé. Vérifie le profil et réessaie.','The list changed. Check the profile and try again.','A lista mudou. Confira o perfil e tente novamente.'),
        local:tr('Stockage indisponible. Les favoris restent dans cet onglet.','Storage unavailable. Favorites stay in this tab.','Sem armazenamento. Os favoritos ficam nesta aba.')
    });

    const icons = {
        star:'M12 2.4l3 6.1 6.7 1-4.85 4.74 1.15 6.7-6-3.16-6 3.16 1.15-6.7L2.3 9.5l6.7-1z',
        close:'M6 6l12 12M6 18L18 6', up:'M5 14l7-7 7 7', down:'M5 10l7 7 7-7',
        grip:'M9 5v1m6-1v1M9 11v1m6-1v1M9 17v1m6-1v1',
        arrow:'M9 5l7 7-7 7', edit:'M4 6h16M4 12h10M4 18h5M19 12v8m-3-3 3 3 3-3',
        check:'M4 12l5 5L20 6', all:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'
    };
    function node(tag, className, text) {
        const el=document.createElement(tag);
        el.className=className;
        if (text != null) el.textContent=text;
        return el;
    }
    function symbol(key) {
        const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
        const d=document.createElementNS(svg.namespaceURI,'path');
        d.setAttribute('d',icons[key]); svg.append(d);
        svg.setAttribute('aria-hidden','true'); svg.setAttribute('viewBox','0 0 24 24');
        svg.setAttribute('class','gf-icon gf-symbol-'+key);
        return svg;
    }
    function describe(el, name) {
        el.title=name;
        el.setAttribute('aria-label',name);
    }
    function button(action, label, icon, text=false) {
        const b=node('button','gf-btn gf-'+action);
        b.type='button'; b.dataset.fav=action;
        describe(b,label);
        if (icon) b.append(symbol(icon));
        if (text) b.append(node('span','gf-label',label));
        return b;
    }
    function thumbnail(slug) {
        const img=node('img','gf-thumb');
        img.alt='';
        img.src='/jeux/'+slug+'/apercu.'+(slug==='jardin-des-tables'?'svg':'webp');
        img.draggable=false;
        return img;
    }

    const wide=matchMedia('(min-width: 1260px)');
    const rail=document.getElementById('ik-fav-rail');
    const drawer=node('dialog','gf-drawer');
    drawer.id='ik-fav-drawer';
    drawer.setAttribute('aria-labelledby','ik-fav-title');
    const panel=node('section','gf-content');
    panel.id='ik-fav-content'; panel.translate=false;
    const status=node('div','gf-status');
    status.setAttribute('role','status'); status.setAttribute('aria-live','polite');
    status.translate=false;
    const open=catalog?document.getElementById('ik-fav-open'):node('button','');
    const filter=document.getElementById('ik-fav-filter');
    open.id='ik-fav-open'; open.type='button'; open.translate=false;
    open.setAttribute('aria-haspopup','dialog');
    open.setAttribute('aria-controls',drawer.id);
    const stars=new Map();
    const cards=new Map();
    if (catalog) {
        const original=[...catalog.querySelectorAll('article[data-game-slug]')];
        original.sort((a,b)=>a.dataset.catalogIndex-b.dataset.catalogIndex);
        for(const card of original) {
            cards.set(card.dataset.gameSlug,card);
            const b=button('star','','star');
            b.translate=false; b.disabled=true;
            b.dataset.slug=card.dataset.gameSlug;
            stars.set(b.dataset.slug,b); card.append(b);
        }
    } else {
        const style=document.createElement('link');
        style.rel='stylesheet'; style.href='/jeux/favoris.css?v=2'; document.head.append(style);
        const slot=document.querySelector('[data-game-language]');
        if (!slot) return;
        slot.prepend(open);
    }
    document.body.append(drawer);
    let profile=null, items=[], titles={}, editing=false, saving=false, failure=false, tabOnly=false;
    let request=0, queued=false, drag=null, toastTimer, lastRead=0;
    const pending=[];
    const inline=()=>Boolean(rail && wide.matches);
    function place() {
        cancelDrag();
        if (inline()) {
            if(drawer.open) drawer.close();
            rail.hidden=false; rail.append(panel); open.hidden=true;
        } else {
            if(rail) rail.hidden=true;
            drawer.append(panel); open.hidden=false;
        }
        render();
    }
    function announce(msg) {
        clearTimeout(toastTimer);
        (drawer.open?drawer:document.body).append(status);
        status.textContent=msg;status.hidden=false;
        toastTimer=setTimeout(()=>{status.hidden=true},3200);
    }
    function mark(b,slug,w) {
        const on=items.includes(slug);
        b.disabled=!profile||!titles[slug];
        b.setAttribute('aria-pressed',String(on));
        describe(b,(on?w.remove:w.add)+' · '+(titles[slug]||slug));
    }
    function orderCatalog(favorites) {
        // Move the existing cards so keyboard navigation follows both views
        // and the search, theme and live-game controls keep their references.
        let next=catalog.firstElementChild;
        const active=document.activeElement;
        for(const slug of new Set([...favorites,...cards.keys()])) {
            const card=cards.get(slug);
            if(!card)continue;
            if(card===next)next=next.nextElementSibling;
            else catalog.insertBefore(card,next);
        }
        if(catalog.contains(active)&&document.activeElement!==active)active.focus({preventScroll:true});
    }
    function row(slug,index,w) {
        const current=slug===game,title=titles[slug];
        const li=node('li','gf-entry');
        li.dataset.slug=slug;
        if (current) li.setAttribute('aria-current','page');
        if(editing) {
            const grip=node('span','gf-handle'); grip.title=w.drag;
            grip.append(symbol('grip')); grip.setAttribute('aria-hidden','true');
            const up=button('up',w.up+' · '+title,'up');
            const down=button('down',w.down+' · '+title,'down');
            up.disabled=index===0; down.disabled=index===items.length-1;
            li.append(grip,node('span','gf-name',title),up,down,button('remove',w.remove+' · '+title,'close'));
        } else {
            const link=node(current?'span':'a','gf-link');
            if(!current) link.href='/jeux/'+slug+'/'+suffix;
            const pos=node('span','gf-pos',index+1);
            pos.setAttribute('aria-hidden','true');
            link.append(pos,thumbnail(slug),node('span','gf-name',title));
            if(current) {
                link.title=w.now;
                link.append(symbol('check'));
            }
            // Keep removal outside the game link so a click or dwell never starts the game.
            const remove=button('remove',w.remove+' · '+title,'star');
            remove.classList.add('gf-unstar');
            li.append(link,remove);
        }
        return li;
    }
    function render() {
        if(drag) return;
        const w=words();
        const active=document.activeElement;
        const focus=panel.contains(active)?active.dataset.fav:null;
        const previous=focus&&active.closest('[data-slug]')?.dataset.slug;
        const oldRow=active.closest('.gf-entry');
        const oldIndex=oldRow?[...oldRow.parentElement.children].indexOf(oldRow):-1;
        const oldList=panel.querySelector('.gf-list');
        const scroll=oldList?.scrollTop||0;
        const count=items.length;
        if(!count)editing=false;
        open.replaceChildren(symbol(filter?'edit':'star'));
        if(filter){
            filter.replaceChildren(symbol('star'),node('span','gf-label',w.chip),node('span','gf-count',count));
            describe(filter,profile?w.filter:failure?w.failed:w.loading);
            open.append(node('span','gf-label',w.manageLabel));
            describe(open,w.manage);
        }else describe(open,w.title+' · '+count);
        open.classList.toggle('gf-selected',items.includes(game));
        for(const [slug,b] of stars)mark(b,slug,w);
        if(catalog && profile)orderCatalog(items);
        const header=node('div','gf-header');
        const heading=node('h2','gf-title',w.title);heading.id='ik-fav-title';
        header.append(symbol('star'),heading,node('span','gf-count',count));
        if(!inline())header.append(button('dismiss',w.close,'close'));
        const children=[header];
        if(!profile) {
            children.push(node('p','gf-msg',failure?w.failed:w.loading));
            if(failure)children.push(button('retry',w.retry,null,true));
        } else {
            const bar=node('div','gf-info');
            const who=node('span','gf-owner',profile.nickname||w.guest);
            who.title=who.textContent; bar.append(who);
            if(count) bar.append(button('organize',editing?w.finish:w.edit,editing?'check':'edit',true));
            children.push(bar);
            if(game&&titles[game]&&!editing){
                const current=node('div','gf-current');
                const intro=node('div','gf-now');
                intro.append(thumbnail(game),node('strong','gf-name',titles[game]));
                const toggle=button('toggle',items.includes(game)?w.remove:w.add,'star',true);
                toggle.dataset.slug=game;mark(toggle,game,w);
                current.append(intro,toggle);children.push(current);
            }
            if (count) {
                if(editing) children.push(node('p','gf-msg',w.sort));
                const list=node('ol','gf-list');
                if(editing)list.classList.add('gf-sort');
                items.forEach((slug,i)=>list.append(row(slug,i,w)));
                children.push(list);
            } else if(catalog) {
                const empty=node('div','gf-empty');
                empty.append(symbol('star'),node('strong','gf-name',w.empty),node('p','gf-msg',w.hint));
                children.push(empty);
            }
            if(!catalog){
                const all=node('a','gf-all',w.library);
                all.prepend(symbol('all')); all.href='/jeux/'+suffix;children.push(all);
            }
        }
        panel.replaceChildren(...children);
        panel.setAttribute('aria-busy',String(saving));
        document.dispatchEvent(new CustomEvent('game-favorites-change',{detail:catalog&&profile?items.slice():null}));
        const list=panel.querySelector('.gf-list');
        if(list)list.scrollTop=scroll;
        if(focus){
            const parent=oldRow ? (list?.querySelector('li[data-slug="'+previous+'"]') || list?.children[Math.min(oldIndex,list.children.length-1)])
                : previous?panel.querySelector('[data-slug="'+previous+'"]'):panel;
            const next=parent?.matches('[data-fav="'+focus+'"]')?parent:parent?.querySelector('[data-fav="'+focus+'"]:not(:disabled)');
            const dest=next||parent?.querySelector('button:not(:disabled)')||panel.querySelector('.gf-organize,.gf-toggle,.gf-dismiss')||stars.get(previous);
            dest?.focus({preventScroll:true});
            if(next?.closest('.gf-list'))next.scrollIntoView({block:'nearest'});
        }
    }

    // Only the guest order is kept in this browser. Signed-in lists stay on the server.
    function guestList(){
        if(tabOnly)return profile?.id===0?items:[];
        try {
            const raw=JSON.parse(localStorage.getItem(guestKey)||'[]');
            return Array.isArray(raw)?[...new Set(raw.filter(s=>typeof s==='string'&&(cards.has(s)||Object.hasOwn(titles,s))))]:[];
        }catch{return []}
    }
    async function refresh(force=false) {
        if(saving||drag){queued=true;return}
        const token=++request;
        try {
            const res=await fetch(endpoint,{cache:'no-store',signal:AbortSignal.timeout(7500)});
            if(!res.ok)throw Error();
            const data=await res.json();
            if(token!==request)return;
            const changed=profile?.id!==data.id;
            if(changed)editing=false;
            titles=data.titles;
            const next=data.id?data.items:guestList();
            const redraw=force||changed||profile?.nickname!==data.nickname||JSON.stringify(items)!==JSON.stringify(next);
            profile=data;items=next;failure=false;lastRead=Date.now();
            if(redraw)render();
        }catch{
            if(token!==request)return;
            failure=true;profile=null;items=[];render();
        }
    }
    function editGuest(action,slug,before){
        const list=guestList();
        const i=list.indexOf(slug);
        if(action==='add'&&i<0)list.push(slug);
        if(action==='remove'&&i>=0)list.splice(i,1);
        if(action==='move'&&i>=0){
            list.splice(i,1);
            const to=before===null?list.length:list.indexOf(before);
            if(to===-1)throw Error();
            list.splice(to,0,slug);
        }
        try{localStorage.setItem(guestKey,JSON.stringify(list))}catch{tabOnly=true}
        return list;
    }
    async function change(action,slug,before=null){
        if(!profile||drag||!Object.hasOwn(titles,slug))return;
        if(saving){
            // Preserve quick selections made on different cards while the server is replying.
            if(action!=='move'&&!pending.some(edit=>edit[1]===slug))pending.push([action,slug,before]);
            return true;
        }
        const who=profile;
        const previous=items.indexOf(slug);
        ++request;saving=true;panel.setAttribute('aria-busy','true');
        let message;
        try{
            if(who.id){
                const res=await fetch(endpoint,{method:'POST',cache:'no-store',keepalive:true,
                    headers:{'Content-Type':'application/json','X-Game-CSRF':who.token},
                    body:JSON.stringify({player:who.id,action,game:slug,before}),signal:AbortSignal.timeout(8000)});
                if(!res.ok)throw Object.assign(Error(),{status:res.status});
                const body=await res.json();
                if(who!==profile)return;
                items=body.items;
                try{localStorage.setItem(syncKey,Date.now().toString())}catch{}
            }else items=editGuest(action,slug,before);
            const w=words();
            if(action==='move')message=titles[slug]+' · '+(items.indexOf(slug)+1)+' / '+items.length;
            else message=(action==='add'?w.added:w.removed)+' · '+titles[slug];
            if(tabOnly&&!who.id)message=w.local;
            return true;
        }catch(e){
            message=[403,409].includes(e.status)?words().changed:words().saveError;
            pending.length=0;queued=true;
        }finally{
            saving=false;render();
            if(message)announce(message);
            if(previous>=0&&action==='move')panel.querySelector('[data-slug="'+slug+'"]')?.scrollIntoView({block:'nearest'});
            if(pending.length&&who===profile)change(...pending.shift());
            else if(queued){queued=false;refresh(true)}
        }
    }
    function moveTo(slug,index){
        const rest=items.filter(s=>s!==slug);
        if(index<0||index>rest.length||index===items.indexOf(slug))return;
        return change('move',slug,rest[index]||null);
    }
    function press(event){
        const b=event.target.closest('[data-fav]');
        if(!b||b.disabled)return;
        event.stopPropagation();
        const slug=b.closest('[data-slug]')?.dataset.slug;
        switch(b.dataset.fav){
            case 'dismiss':drawer.close();break;
            case 'retry':refresh(true);break;
            case 'organize':editing=!editing;render();break;
            case 'toggle':case 'star':change(items.includes(slug)?'remove':'add',slug);break;
            case 'remove':change('remove',slug);break;
            case 'up':moveTo(slug,items.indexOf(slug)-1);break;
            case 'down':moveTo(slug,items.indexOf(slug)+1);break;
        }
    }
    for (const b of stars.values())b.addEventListener('click',press);
    panel.addEventListener('click',press);
    drawer.addEventListener('keydown',e=>e.stopPropagation());
    drawer.addEventListener('click',e=>{
        if(e.target!==drawer)return;
        const r=drawer.getBoundingClientRect();
        if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)drawer.close();
    });
    drawer.addEventListener('close',()=>{
        cancelDrag();editing=false;status.hidden=true;render();if(!inline())open.focus({preventScroll:true});
    });
    open.addEventListener('click',e=>{
        e.stopPropagation();
        if(drawer.open||inline())return;
        document.dispatchEvent(new Event('game-window-open'));
        drawer.showModal();
        if(failure||Date.now()-lastRead>5000)refresh();
    });

    function cancelDrag(){
        if(!drag)return;
        cancelAnimationFrame(drag.raf);
        drag.item.style.removeProperty('transform');
        drag.item.classList.remove('gf-dragging');
        drag=null;
    }
    function dragTick(){
        const d=drag;
        if(!d)return;
        const r=d.list.getBoundingClientRect();
        if(d.y<r.top+24)d.list.scrollTop-=7;
        if(d.y>r.bottom-24)d.list.scrollTop+=7;
        d.item.style.transform='none';
        const rect=d.item.getBoundingClientRect();
        const center=d.y-d.offset+rect.height/2;
        const other=[...d.list.children].filter(li=>li!==d.item);
        const before=other.find(li=>{
            const r=li.getBoundingClientRect();return center<r.top+r.height/2;
        });
        if((before||null)!==d.item.nextElementSibling)d.list.insertBefore(d.item,before||null);
        const top=d.item.getBoundingClientRect().top;
        d.item.style.transform='translateY('+(d.y-d.offset-top)+'px)';
        d.raf=requestAnimationFrame(dragTick);
    }
    panel.addEventListener('pointerdown',e=>{
        if(!e.target.closest('.gf-handle')||!e.isPrimary||e.button!==0||saving)return;
        e.preventDefault();
        const item=e.target.closest('li');
        panel.setPointerCapture(e.pointerId);
        drag={item,list:item.parentNode,id:e.pointerId,y:e.clientY,offset:e.clientY-item.getBoundingClientRect().top};
        item.classList.add('gf-dragging');dragTick();
    });
    panel.addEventListener('pointermove',e=>{if(drag&&drag.id===e.pointerId)drag.y=e.clientY});
    panel.addEventListener('pointerup',e=>{
        if(!drag||drag.id!==e.pointerId)return;
        const {item,list}=drag;
        const target=[...list.children].indexOf(item);
        cancelDrag();moveTo(item.dataset.slug,target);
        if(queued&&!saving){queued=false;refresh(true)}
    });
    panel.addEventListener('lostpointercapture',()=>{if(drag){cancelDrag();render()}});
    window.addEventListener('storage',e=>{
        if(e.key===guestKey||e.key===syncKey||!e.key)refresh();
    });
    window.addEventListener('pageshow',e=>{if(e.persisted)refresh(true)});
    window.addEventListener('focus',()=>{if(Date.now()-lastRead>1000)refresh()});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
    for(const name of ['game-player-changed','game-session-ended']){
        document.addEventListener(name,()=>{
            cancelDrag();++request;pending.length=0;profile=null;items=[];render();refresh(true);
        });
    }
    document.addEventListener('game-language-change',()=>{render();refresh(true)});
    // The Duo picker uses the same ordered list and save path as the catalogue.
    // A guest list or a previous profile must never populate a player's invitation.
    window.ikamyFavorites={
        list(id){return id && id===profile?.id ? items.slice() : null},
        toggle(id,slug){
            if(!id || id!==profile?.id)return false;
            return change(items.includes(slug)?'remove':'add',slug);
        },
        retry(){return refresh(true)}
    };
    wide.addEventListener('change',place);
    if(catalog?.hasAttribute('data-guest'))orderCatalog(guestList());
    place();refresh();
})();
