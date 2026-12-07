// 통계: 방문 수, 많이 본 프로젝트, 들어온 경로, 기기, 챗봇 질문
import { useEffect, useMemo, useState } from 'react';
import { store } from './store.js';

const DAY = 864e5;
const kday = (d) => new Date(new Date(d).getTime() + 9 * 36e5).toISOString().slice(0, 10); // 한국 날짜
const fmt = (d) => { const t = new Date(d); return `${t.getMonth() + 1}/${t.getDate()} ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`; };
const REF = { 'linkedin.com': '링크드인', 'jobkorea.co.kr': '잡코리아', 'saramin.co.kr': '사람인', 'wanted.co.kr': '원티드', 'remember.co.kr': '리멤버', 'notion.site': '노션', 'google.com': '구글', 'naver.com': '네이버', 'daum.net': '다음', 'kakao.com': '카카오' };
const refName = (r) => { if (!r) return '직접 방문'; const k = Object.keys(REF).find((x) => r === x || r.endsWith('.' + x)); return k ? REF[k] : r; };

function count(arr, key) {
  const m = new Map();
  for (const x of arr) { const k = key(x); if (k) m.set(k, (m.get(k) || 0) + 1); }
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

function Bars({ list, max }) {
  const top = max || Math.max(1, ...list.map((x) => x[1]));
  return (
    <ul className="st-bars">
      {list.map(([k, v]) => (
        <li key={k}><span className="st-k">{k}</span><span className="st-bar"><i style={{ width: (v / top) * 100 + '%' }} /></span><b>{v}</b></li>
      ))}
      {!list.length && <li className="muted sm">아직 기록이 없어요.</li>}
    </ul>
  );
}

const SRC = { ai: 'AI 답변', junk: '장난 질문 안내', instant: '고정 답변', fallback: '대체 답변' };
function ChatList({ list, onDel }) {
  if (!list.length) return <p className="muted sm">아직 질문이 없어요.</p>;
  return (
    <ul className="st-chats">
      {list.map((c) => (
        <li key={c.id}>
          <div className="st-q">
            <b>{c.q}</b>
            <span className="st-meta">{fmt(c.ts)} · {SRC[c.source] || c.source || ''}</span>
            <button className="link sm" onClick={() => onDel(c.id)}>지우기</button>
          </div>
          {c.answer && <p className="st-a">{c.answer}</p>}
        </li>
      ))}
    </ul>
  );
}

// 사이트를 만들며 본인이 들어간 기록이 대부분인 기간은 기본으로 빼고 본다 (기록은 지우지 않음)
const START_KEY = 'pf-stats-start';
const DEFAULT_START = '2026-12-08';
const readStart = () => { try { return localStorage.getItem(START_KEY) || DEFAULT_START; } catch { return DEFAULT_START; } };

function Visits({ list, title }) {
  if (!list) return <p className="muted sm">불러오는 중…</p>;
  if (!list.length) return <p className="muted sm">아직 다른 사이트에서 들어온 기록이 없어요.</p>;
  return (
    <ul className="st-visits">
      {list.map((v) => (
        <li key={v.key}>
          <div className="st-vh"><b>{refName(v.ref)}</b><span className="st-meta">{fmt(v.ts)} · {v.device === 'mobile' ? '모바일' : v.device === 'tablet' ? '태블릿' : 'PC'} · {v.pages.length}페이지</span></div>
          <p className="st-path">{v.pages.map((r) => (r.slug ? title(r.slug) : r.path === '/' ? '메인' : r.path.replace(/^\/|\/$/g, ''))).join(' → ')}</p>
        </li>
      ))}
    </ul>
  );
}

export default function StatsPage({ projects, onError }) {
  const today0 = kday(Date.now());
  const [start, setStart] = useState(readStart);
  const [withOld, setWithOld] = useState(false);
  const saveStart = (v) => { setStart(v); try { localStorage.setItem(START_KEY, v); } catch {} };
  const [visits, setVisits] = useState(null);
  const [range, setRange] = useState(() => { const f = kday(Date.now() - 29 * DAY), st = readStart(); return { from: st > f && st <= today0 ? st : f, to: today0 }; });
  const preset = (n) => setRange({ from: kday(Date.now() - (n - 1) * DAY), to: kday(Date.now()) });
  const days = Math.max(1, Math.round((new Date(range.to) - new Date(range.from)) / DAY) + 1);
  const since = new Date(range.from + 'T00:00:00+09:00').toISOString();
  const until = new Date(new Date(range.to + 'T00:00:00+09:00').getTime() + DAY).toISOString();
  const [rows, setRows] = useState(null);
  const [chats, setChats] = useState([]);
  const [open, setOpen] = useState(false);
  const [kw, setKw] = useState('');
  const shown = useMemo(() => (kw ? chats.filter((c) => (c.q + ' ' + (c.answer || '')).includes(kw)) : chats), [chats, kw]);
  useEffect(() => {
    if (!open) return;
    const f = (e) => e.key === 'Escape' && setOpen(false);
    addEventListener('keydown', f);
    return () => removeEventListener('keydown', f);
  }, [open]);

  useEffect(() => {
    setRows(null);
    Promise.all([store.views(since, until), store.chats(since, until)])
      .then(([v, c]) => {
        const cut = new Date(start + 'T00:00:00+09:00').getTime();
        const keep = (r) => withOld || new Date(r.ts).getTime() >= cut;
        setRows(v.filter(keep)); setChats(c.filter(keep));
      })
      .catch((e) => { setRows([]); onError(e.message); });
  }, [since, until, start, withOld]);

  // 다른 사이트에서 들어온 방문: 기간과 상관없이 전체 기록에서, 같은 날 같은 방문자가 본 페이지를 이어서 보여 준다
  useEffect(() => {
    const from = new Date('2026-01-01T00:00:00+09:00').toISOString();
    store.views(from, new Date(Date.now() + DAY).toISOString()).then((all) => {
      const own = (r) => !r || /(^|\.)leedalnim\.github\.io$/.test(r) || r === 'localhost';
      const groups = new Map();
      for (const r of all) {
        const k = kday(r.ts) + '|' + r.visitor;
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push(r);
      }
      const out = [];
      for (const [k, list] of groups) {
        const first = list.find((r) => !own(r.ref));
        if (!first) continue;
        const pages = list.filter((r) => r.ts >= first.ts);
        out.push({ key: k, ref: first.ref, ts: first.ts, device: first.device, pages });
      }
      setVisits(out.sort((a, b) => (a.ts < b.ts ? 1 : -1)));
    }).catch(() => setVisits([]));
  }, []);

  const s = useMemo(() => {
    if (!rows) return null;
    const sum = (list) => ({ v: list.length, u: new Set(list.map((r) => kday(r.ts) + r.visitor)).size });
    const daily = [];
    for (let i = 0; i < days; i++) {
      const d = kday(new Date(range.from + 'T00:00:00+09:00').getTime() + i * DAY);
      const list = rows.filter((r) => kday(r.ts) === d);
      daily.push({ d, v: list.length, u: new Set(list.map((r) => r.visitor)).size });
    }
    const title = (slug) => projects.find((p) => p.slug === slug)?.title || slug;
    return {
      all: sum(rows), daily, avg: (rows.length / days).toFixed(1),
      top: count(rows.filter((r) => r.slug), (r) => title(r.slug)).slice(0, 10),
      pages: count(rows, (r) => (r.slug ? null : r.path)).slice(0, 8),
      refs: count(rows, (r) => refName(r.ref)).slice(0, 8),
      dev: count(rows, (r) => (r.device === 'mobile' ? '모바일' : r.device === 'tablet' ? '태블릿' : 'PC')),
      chatTotal: chats.length,
    };
  }, [rows, chats, projects, days, range.from]);

  async function del(id) {
    if (!confirm('이 질문 기록을 지울까요?')) return;
    try { await store.removeChat(id); setChats((c) => c.filter((x) => x.id !== id)); } catch (e) { onError(e.message); }
  }

  const maxV = s ? Math.max(1, ...s.daily.map((x) => x.v)) : 1;
  return (
    <div className="page st">
      <div className="page-head">
        <h1>통계</h1>
        <div className="st-range">
          {[7, 30, 90].map((n) => {
            const on = range.to === today0 && days === n;
            return <button key={n} className={'btn sm ' + (on ? 'primary' : 'ghost')} onClick={() => preset(n)}>{n}일</button>;
          })}
          <input type="date" className="st-date" value={range.from} max={range.to} onChange={(e) => e.target.value && setRange((r) => ({ ...r, from: e.target.value }))} aria-label="시작일" />
          <span className="muted">~</span>
          <input type="date" className="st-date" value={range.to} min={range.from} max={today0} onChange={(e) => e.target.value && setRange((r) => ({ ...r, to: e.target.value }))} aria-label="종료일" />
        </div>
      </div>
      <p className="muted sm">접속 주소(IP)는 저장하지 않고, 같은 날 같은 방문자는 한 명으로 셉니다. 관리자로 로그인한 브라우저와, 주소 끝에 ?me를 붙여 한 번 연 기기의 방문은 빠집니다.</p>
      <div className="st-start">
        <label>집계 시작일 <input type="date" className="st-date" value={start} max={today0} onChange={(e) => e.target.value && saveStart(e.target.value)} /></label>
        <span className="muted sm">이 날짜 전 기록은 사이트를 만들며 직접 들어간 게 대부분이라 숫자에서 뺍니다. 기록은 지우지 않아요.</span>
        <label className="st-old"><input type="checkbox" checked={withOld} onChange={(e) => setWithOld(e.target.checked)} /> 이전 기록도 포함</label>
      </div>
      {!s ? <p className="muted">불러오는 중…</p> : (
        <>
          <div className="st-cards">
            <div><span>기간 조회수</span><b>{s.all.v}</b><em>{range.from.slice(5).replace('-', '.')} ~ {range.to.slice(5).replace('-', '.')} · {days}일</em></div>
            <div><span>기간 방문자</span><b>{s.all.u}</b><em>같은 날 같은 사람은 한 명</em></div>
            <div><span>하루 평균 조회</span><b>{s.avg}</b><em>기간 조회수 ÷ {days}일</em></div>
            <div><span>챗봇 질문</span><b>{s.chatTotal}</b><em>아래에서 내용 확인</em></div>
          </div>
          <section className="st-box">
            <h2>날짜별 조회수</h2>
            <div className="st-chart">
              {s.daily.map((x) => (
                <div key={x.d} title={`${x.d} · 조회 ${x.v} · 방문자 ${x.u}`}><i style={{ height: (x.v / maxV) * 100 + '%' }} /><span>{days <= 31 || x.d.endsWith('01') ? x.d.slice(8) : ''}</span></div>
              ))}
            </div>
          </section>
          <div className="st-grid">
            <section className="st-box"><h2>많이 본 프로젝트</h2><Bars list={s.top} /></section>
            <section className="st-box"><h2>들어온 경로</h2><Bars list={s.refs} /></section>
            <section className="st-box"><h2>페이지</h2><Bars list={s.pages} /></section>
            <section className="st-box"><h2>기기</h2><Bars list={s.dev} /></section>
          </div>
          <section className="st-box">
            <h2>다른 사이트에서 들어온 방문 <span className="muted sm">전체 기간 · 최근 순 · 들어온 뒤 본 페이지까지</span></h2>
            <Visits list={visits} title={(slug) => projects.find((p) => p.slug === slug)?.title || slug} />
          </section>
          <section className="st-box">
            <div className="st-head">
              <h2>챗봇 질문 <span className="muted sm">기간 내 최근 {Math.min(chats.length, 5)}개</span></h2>
              {chats.length > 0 && <button className="btn sm ghost" onClick={() => setOpen(true)}>전체 보기 ({chats.length})</button>}
            </div>
            <ChatList list={chats.slice(0, 5)} onDel={del} />
          </section>
          {open && (
            <div className="st-modal" role="dialog" aria-modal="true" aria-label="챗봇 질문 전체" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
              <div className="st-modal-box">
                <div className="st-modal-top">
                  <h2>챗봇 질문 전체 <span className="muted sm">{shown.length}개</span></h2>
                  <input className="st-search" placeholder="질문이나 답변에서 찾기" value={kw} onChange={(e) => setKw(e.target.value)} autoFocus />
                  <button className="icon-btn" onClick={() => setOpen(false)} aria-label="닫기">✕</button>
                </div>
                <div className="st-modal-body"><ChatList list={shown} onDel={del} /></div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
