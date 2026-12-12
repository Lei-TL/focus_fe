import { createRenderer, CENTERS, WIDTH, HEIGHT } from './render.js';
const $ = s => document.querySelector(s);
const stage = $('#pair'), status = $('#state');
const wind = $('#wind'), menu = $('#session'), dot = $('#dot');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
// Standalone, fictitious handoffs. Never infer productivity from commit counts.
const handoffs = [
  ['test/month-end','Test ranh giới tháng','MonthBoundaryTests.cs','Đã kiểm tra phiên kết thúc trước nửa đêm.','Thêm ca đúng 00:00 theo giờ hồ sơ.'],
  ['feat/session-paging','Phân trang lịch sử phiên','ListSessions.cs','Đã sắp xếp theo thời gian bắt đầu. Hai phiên cùng giây có thể đổi thứ tự.','Thêm khóa phụ theo ID và kiểm tra trang kế tiếp.'],
  ['review/session-api','Review bộ lọc lịch sử','SessionQuery.cs','Đã đọc phần lọc theo tháng. Chưa kiểm tra tháng trống.','Đối chiếu phản hồi rỗng với kiểu dữ liệu của giao diện.'],
  ['review/sign-in','Review luồng đăng nhập','SignIn.cs','Đã kiểm tra đăng nhập thành công. Chưa thử tài khoản bị khóa.','Đối chiếu thông báo lỗi với trạng thái tài khoản.'],
  ['fix/local-midnight','Phiên qua nửa đêm hiển thị sai tháng','SessionCalendar.cs','Đã tái hiện lỗi ở màn lịch sử. Bộ lọc lấy tháng theo UTC, còn cây dùng giờ hồ sơ.','Thêm test cho phiên từ 23:55 ngày 31/12 đến 00:10 ngày 01/01 theo giờ Việt Nam.'],
  ['review/score','Review điểm phiên','ScoreResult.cs','Đã đọc công thức tính điểm. Còn thiếu ca dữ liệu bất thường.','Kiểm tra event nằm ngoài thời gian phiên.'],
  ['test/timeout','Test phiên hết giờ','TimeoutTests.cs','Đã có ca hết giờ khi ứng dụng đang mở.','Mô phỏng mở lại sau khi đồng hồ đã dừng.'],
  ['test/offline','Test đồng bộ ngoại tuyến','SyncTests.cs','Phiên được lưu khi mất mạng. Khi kết nối lại, có hai yêu cầu gửi đi.','Kiểm tra khóa chống ghi trùng trên lần thử lại.'],
  ['review/tree-cache','Review cache cây tháng','TreeCache.cs','Đã kiểm tra khóa theo người dùng. Còn trường hợp đổi múi giờ.','So sánh khóa cache trước và sau khi đổi hồ sơ.'],
  ['review/refresh','Review làm mới token','RefreshToken.cs','Đã xem luồng làm mới khi chỉ có một yêu cầu.','Kiểm tra hai yêu cầu song song khi token hết hạn.'],
];
const dev = new URLSearchParams(location.search).get('dev')==='1';
const rankOf = leaf => Number(leaf.parentId.split('-').at(-1));
const types = { Coding:'Viết code', CodeReview:'Review code', Testing:'Kiểm thử', Debugging:'Gỡ lỗi' };
function workItem(leaf) {
  const rank=rankOf(leaf);
  return 'FOC-'+(121+rank)+' · '+handoffs[rank][1];
}
const phase = ['5 dáng','Mầm','Cây non','Leo cọc','Phân nhánh','Trưởng thành'];
async function boot(){
  const [ck, ...files] = await Promise.all([window.CanvasKitInit({locateFile:name=>name}),
    ...['window','pot','leaves'].map(async name=>{
      const result=await fetch('art/'+name+'.png');
      if(!result.ok) throw Error('Thiếu tranh '+name);
      return [name,await result.arrayBuffer()];
    })]);
  const renderer=createRenderer(ck,$('canvas'),Object.fromEntries(files));
  // CanvasKit can substitute a software canvas during initialization.
  const el=$('canvas');
  let current=0, windOn=!reduce.matches, selected=null, time=0, last=0, frame=0;
  const work=$('#work');
  const mature=renderer.scenes[4].leaves;
  function pickBranch(){
    const idx=mature.findLastIndex(leaf=>rankOf(leaf)===Number(work.value));
    menu.value='5/'+idx;
    showSelection();
  }
  function populateDesk(leaf){
    const rank=rankOf(leaf);
    work.value=String(rank);
    const [,title,file,note,next]=handoffs[rank];
    $('#issue').textContent=title;
    $('#file').textContent='Focus.Be / '+file;
    $('#checkpoint').textContent=note;
    $('#next').textContent=next;
    const log=$('#log');
    log.replaceChildren();
    const sessions=mature.filter(l=>l.parentId===leaf.parentId);
    $('#logTitle').textContent=sessions.length+' phiên trên nhánh này';
    sessions.forEach((item,i)=>{
      const row=document.createElement('button');
      row.setAttribute('aria-pressed',String(item.id===leaf.id));
      const score=document.createElement('small');
      score.textContent='Chất lượng '+Math.round(item.quality*100)+'%';
      row.append((i+1)+' · '+types[item.type]+' · '+(i===0?20:35)+' phút',score);
      row.addEventListener('click',()=>{
        menu.value='5/'+mature.indexOf(item);
        showSelection();
        log.children[i].focus({preventScroll:true});
      });
      log.append(row);
    });
  }
  if(dev){
    document.body.classList.add('dev');
    document.title='Focus · Quay lại code';
    $('#desk').hidden=false;
    $('#view').href='./';
    $('#view').textContent='So sánh 5 dáng';
    $('h1').textContent='Quay lại code';
    $('.intro p').textContent='Focus.Be · Phiên và nhánh Git minh họa';
    $('.mode').textContent='Workspace';
    el.setAttribute('aria-label','Cây tháng. Chọn lá hoặc dùng danh sách nhánh và các nút phiên.');
    handoffs.forEach(([name],i)=>work.add(new Option('FOC-'+(121+i)+'  /  '+name,String(i))));
    work.value='4';
    work.addEventListener('change',pickBranch);
  }
  function highlight(){
    const t=selected && renderer.targets.find(o=>o.leaf.id===selected.leaf.id && o.stage===selected.stage);
    dot.hidden=!t;
    if(!t) return;
    dot.style.left=(el.offsetLeft+el.clientWidth*t.x/WIDTH)+'px';
    dot.style.top=(el.clientHeight*t.y/HEIGHT)+'px';
  }
  function showSelection(){
    if(!menu.value){selected=null; $('#meta').replaceChildren();dot.hidden=true;return;}
    const [n,i]=menu.value.split('/').map(Number);
    const leaf=renderer.scenes[n-1].leaves[i];
    selected={stage:n,leaf};
    if(dev){populateDesk(leaf);draw();return;}
    $('#meta').replaceChildren(...[['Dáng',phase[n]],['Loại việc',types[leaf.type]],['Chất lượng',Math.round(100*leaf.quality)+'%']].map(([title,value])=>{
      const group=document.createElement('div'),label=document.createElement('span'),data=document.createElement('b');
      label.textContent=title;data.textContent=value;group.append(label,data);return group;
    }));
    highlight();
  }
  function position(){
    const x=current?CENTERS[current-1]:WIDTH/2;
    const frameWidth=el.parentElement.getBoundingClientRect().width;
    const canvasWidth=el.getBoundingClientRect().width;
    const inset=Math.min(0,Math.max(frameWidth-canvasWidth,frameWidth/2-x*canvasWidth/WIDTH));
    for(const node of document.querySelectorAll('.frame>*:not(#dot)')) node.style.left=inset+'px';
    highlight();
  }
  function setStage(n){
    current=n;
    const url=new URL(location.href);
    if(n && !dev) url.searchParams.set('stage',String(n));
    else url.searchParams.delete('stage');
    history.replaceState(null,'',url);
    stage.classList.toggle('closeup',n>0);
    for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-pressed',String(+b.dataset.stage===n));
    menu.replaceChildren(new Option('Chọn một phiên…',''));
    for(const s of renderer.scenes){
      if(current&&s.stage!==current) continue;
      const group=document.createElement('optgroup');
      group.label=phase[s.stage];
      s.leaves.forEach((leaf,i)=>{
        const title=workItem(leaf);
        group.append(new Option((i+1)+' · '+title,s.stage+'/'+i));
      });
      menu.append(group);
    }
    $('#stat').textContent=(current?(menu.options.length-1)+' lá':'2 → 18 lá')+' · CanvasKit';
    showSelection();position();
  }
  el.addEventListener('click',ev=>{
    const r=el.getBoundingClientRect();
    const x=(ev.clientX-r.left)*WIDTH/r.width, y=(ev.clientY-r.top)*HEIGHT/r.height;
    let best=1.2;let value='';
    for(const t of renderer.targets){
      const idx=t.stage-1;
      if(idx<0 || (current && idx+1!==current)) continue;
      const leaf=t.leaf, dx=t.x-x,dy=t.y-y;
      const co=Math.cos(leaf.angle),si=Math.sin(leaf.angle);
      const d=Math.hypot((dx*co+dy*si)/Math.max(12,leaf.length*.6),(dy*co-dx*si)/Math.max(12,leaf.width*.55));
      if(d<best){best=d;value=(idx+1)+'/'+renderer.scenes[idx].leaves.findIndex(l=>l.id===leaf.id);}
    }
    if(dev && !value) return;
    menu.value=value;
    showSelection();
  });
  function draw(){
    renderer.render(time,windOn?1:0,dev && selected?.leaf.parentId);
    if(selected) highlight();
  }
  function animate(now){
    if(!last)last=now;
    if(now-last>=1000/30-1){time+=Math.min(.1,(now-last)/1000);draw();last=now;}
    frame=requestAnimationFrame(animate);
  }
  function sync(){
    cancelAnimationFrame(frame);
    wind.setAttribute('aria-pressed',String(windOn));
    wind.querySelector('span').textContent=windOn?'Dừng gió':'Bật gió';
    if(document.hidden)return;
    last=0;draw();if(windOn) frame=requestAnimationFrame(animate);
  }
  $('#stages').addEventListener('click',ev=>{const b=ev.target.closest('button');if(b)setStage(Number(b.dataset.stage));});
  menu.addEventListener('change',showSelection);
  wind.addEventListener('click',()=>{windOn=!windOn;sync();});
  reduce.addEventListener('change',()=>{windOn=!reduce.matches;sync();});
  document.addEventListener('visibilitychange',sync);
  new ResizeObserver(position).observe(el.parentElement);
  window.addEventListener('pagehide',event=>{if(!event.persisted){cancelAnimationFrame(frame);renderer.dispose();}});
  const start=Number(new URLSearchParams(location.search).get('stage'));
  setStage(dev ? 5 : Number.isInteger(start)&&start>=1&&start<=5?start:0);
  if(dev) pickBranch();
  sync();wind.disabled=false;status.hidden=true;
}
boot().catch(error=>{status.textContent='Không thể mở bản thử. '+(error.message||String(error));console.error(error);});
