const SESSION_KEY = 'dnd_agro_session_v2';
const RECORDS_KEY = 'dnd_agro_records_v2';
const ADMIN_KEY = 'dnd_agro_admin_v2';
const ADMIN_PASS = 'DND2026'; // Troque pela sua chave privada
const WHATSAPP_NUMBER = '5544999985942'; // Troque pelo seu número com DDD

const modalConfigs = {
  cnpj: {
    title: 'Login & Cadastro por CNPJ',
    desc: 'Consulte dados públicos da empresa (BrasilAPI) ou preencha manualmente.',
    fields: `
      <div class="field">
        <label for="cnpjNumero">CNPJ (14 dígitos)</label>
        <div class="inline-row">
          <input type="text" id="cnpjNumero" required placeholder="00.000.000/0000-00" />
          <button type="button" class="btn-light-outline" id="btnBuscarCnpj">Buscar</button>
        </div>
        <div class="status-msg" id="lookupStatus"></div>
      </div>
      <div class="field"><label for="razaoSocial">Razão Social</label><input type="text" id="razaoSocial" required /></div>
      <div class="field"><label for="localCnpj">Município / UF</label><input type="text" id="localCnpj" required /></div>
    `
  },
  car: {
    title: 'Login & Cadastro por CAR',
    desc: 'Informe o código do Cadastro Ambiental Rural (CAR) e a área da fazenda.',
    fields: `
      <div class="field"><label for="codigoCar">Código do CAR</label><input type="text" id="codigoCar" required placeholder="PR-4115200-..." /></div>
      <div class="field"><label for="areaCar">Área Produtiva (ha)</label><input type="text" id="areaCar" required placeholder="120 ha" /></div>
      <div class="field"><label for="municipioCar">Município / UF</label><input type="text" id="municipioCar" required placeholder="Maringá - PR" /></div>
    `
  },
  pronaf: {
    title: 'Login & Cadastro PRONAF',
    desc: 'Informe DAP/CAF e linha de enquadramento da agricultura familiar.',
    fields: `
      <div class="field"><label for="dapCaf">Número DAP / CAF</label><input type="text" id="dapCaf" required minlength="6" /></div>
      <div class="field"><label for="linhaPronaf">Linha PRONAF</label><input type="text" id="linhaPronaf" required placeholder="Mais Alimentos / Custeio" /></div>
      <div class="field"><label for="localPronaf">Município / UF</label><input type="text" id="localPronaf" required /></div>
    `
  },
  outras: {
    title: 'Outras Opções de Cadastro',
    desc: 'Cadastre por CCIR, ITR, CPF ou Matrícula.',
    fields: `
      <div class="field">
        <label for="tipoOutro">Modalidade</label>
        <select id="tipoOutro">
          <option value="CCIR">CCIR</option>
          <option value="ITR">ITR / NIRF</option>
          <option value="CPF">CPF</option>
          <option value="MATRICULA">Matrícula</option>
        </select>
      </div>
      <div class="field"><label for="valorOutro">Número</label><input type="text" id="valorOutro" required minlength="5" /></div>
      <div class="field"><label for="localOutro">Propriedade / UF</label><input type="text" id="localOutro" required /></div>
    `
  }
};

function getSession() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY)) || null; } catch { return null; }
}
function setSession(data) {
  if (data) localStorage.setItem(SESSION_KEY, JSON.stringify(data));
  else localStorage.removeItem(SESSION_KEY);
  renderHeaderAuth();
  prefillContact();
}
function getRecords() {
  try { return JSON.parse(localStorage.getItem(RECORDS_KEY)) || []; } catch { return []; }
}
function addRecord(rec) {
  const list = getRecords();
  list.unshift(rec);
  localStorage.setItem(RECORDS_KEY, JSON.stringify(list));
  renderRecords();
}
function cleanDigits(v) { return String(v || '').replace(/\D/g, ''); }
function esc(v) {
  return String(v || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

function renderHeaderAuth() {
  const authEl = document.getElementById('headerAuth');
  if (!authEl) return;
  const session = getSession();
  if (!session) {
    authEl.innerHTML = `<button type="button" class="btn-gold" data-open-modal="cnpj">Entrar / Cadastrar</button>`;
  } else {
    const initials = (session.responsavel || 'U').split(/\s+/).slice(0, 2).map(p => p[0].toUpperCase()).join('');
    authEl.innerHTML = `
      <div class="user-chip">
        <span class="user-avatar">${esc(initials)}</span>
        <span><span class="dot-live"></span> ${esc(session.responsavel)} • ${esc(session.tipo.toUpperCase())}</span>
        <button type="button" class="btn-sair" id="btnSair">Sair</button>
      </div>
    `;
    document.getElementById('btnSair').addEventListener('click', () => setSession(null));
  }
  bindModalButtons();
}

function prefillContact() {
  const session = getSession();
  if (!session) return;
  const n = document.getElementById('contatoNome');
  const p = document.getElementById('contatoProp');
  if (n && !n.value) n.value = session.responsavel || '';
  if (p && !p.value) p.value = session.resumoLocal || '';
}

function renderRecords() {
  const tbody = document.getElementById('recordsBody');
  const count = document.getElementById('recordsCount');
  const rows = getRecords();
  if (count) count.textContent = String(rows.length);
  if (!tbody) return;
  if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;">Nenhum registro salvo.</td></tr>`;
    return;
  }
  tbody.innerHTML = rows.map(r => `
    <tr>
      <td>${esc(r.dataHora)}</td>
      <td><strong>${esc(r.tipo.toUpperCase())}</strong></td>
      <td>${esc(r.responsavel)}</td>
      <td><code>${esc(r.documento)}</code></td>
      <td>${esc(r.resumoLocal)}</td>
      <td>${esc(r.contato)}</td>
    </tr>
  `).join('');
}

async function lookupCnpj() {
  const digits = cleanDigits(document.getElementById('cnpjNumero').value);
  const st = document.getElementById('lookupStatus');
  if (digits.length !== 14) { st.textContent = 'Informe 14 dígitos.'; st.classList.add('err'); return; }
  st.textContent = 'Consultando CNPJ...'; st.classList.remove('err');
  try {
    const res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${digits}`);
    if (!res.ok) throw new Error();
    const d = await res.json();
    document.getElementById('razaoSocial').value = d.razao_social || d.nome_fantasia || '';
    document.getElementById('localCnpj').value = `${d.municipio || ''} - ${d.uf || ''}`;
    st.textContent = `Dados carregados: ${d.razao_social || digits}`;
  } catch {
    st.textContent = 'Falha na consulta automática; preencha manualmente.';
    st.classList.add('err');
  }
}

function openModal(type) {
  const cfg = modalConfigs[type] || modalConfigs.cnpj;
  const modal = document.getElementById('authModal');
  document.getElementById('modalTipo').value = type;
  document.getElementById('modalTitle').textContent = cfg.title;
  document.getElementById('modalDesc').textContent = cfg.desc;
  document.getElementById('modalFields').innerHTML = cfg.fields;
  document.getElementById('modalStatus').textContent = '';
  modal.classList.add('open');
  const btn = document.getElementById('btnBuscarCnpj');
  if (btn) btn.addEventListener('click', lookupCnpj);
}

function closeModal() {
  document.getElementById('authModal')?.classList.remove('open');
}

function bindModalButtons() {
  document.querySelectorAll('[data-open-modal]').forEach(btn => {
    btn.onclick = () => openModal(btn.dataset.openModal);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  // Dropdown
  const dd = document.getElementById('cadDropdown');
  document.getElementById('cadDropBtn')?.addEventListener('click', e => {
    e.stopPropagation();
    dd?.classList.toggle('open');
  });
  document.addEventListener('click', () => dd?.classList.remove('open'));

  // WhatsApp link
  const wa = document.getElementById('waFloat');
  if (wa) {
    wa.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent('Olá, DND Agro! Vim pelo site e gostaria de falar sobre gestão comercial.')}`;
  }

  // Modal eventos
  document.getElementById('modalClose')?.addEventListener('click', closeModal);
  document.getElementById('authModal')?.addEventListener('click', e => { if (e.target.id === 'authModal') closeModal(); });

  document.getElementById('authForm')?.addEventListener('submit', e => {
    e.preventDefault();
    const tipo = document.getElementById('modalTipo').value;
    const responsavel = document.getElementById('cadResp').value.trim();
    const contato = document.getElementById('cadContato').value.trim();
    let documento = '', resumoLocal = '';

    if (tipo === 'cnpj') {
      documento = cleanDigits(document.getElementById('cnpjNumero').value);
      resumoLocal = `${document.getElementById('razaoSocial').value.trim()} (${document.getElementById('localCnpj').value.trim()})`;
    } else if (tipo === 'car') {
      documento = document.getElementById('codigoCar').value.trim().toUpperCase();
      resumoLocal = `${document.getElementById('municipioCar').value.trim()} • ${document.getElementById('areaCar').value.trim()}`;
    } else if (tipo === 'pronaf') {
      documento = document.getElementById('dapCaf').value.trim();
      resumoLocal = `${document.getElementById('localPronaf').value.trim()} • ${document.getElementById('linhaPronaf').value.trim()}`;
    } else {
      documento = `${document.getElementById('tipoOutro').value}: ${document.getElementById('valorOutro').value.trim()}`;
      resumoLocal = document.getElementById('localOutro').value.trim();
    }

    const record = { dataHora: new Date().toLocaleString('pt-BR'), tipo, responsavel, documento, resumoLocal, contato };
    addRecord(record);
    setSession(record);
    document.getElementById('modalStatus').textContent = 'Login concluído e dados salvos.';
    setTimeout(closeModal, 700);
  });

  // Contato exige login
  document.getElementById('contactForm')?.addEventListener('submit', e => {
    e.preventDefault();
    const st = document.getElementById('contactStatus');
    const session = getSession();
    if (!session) {
      st.textContent = 'Faça login (CAR, PRONAF ou CNPJ) antes de enviar.';
      st.classList.add('err');
      openModal('cnpj');
      return;
    }
    const nome = document.getElementById('contatoNome').value.trim();
    const prop = document.getElementById('contatoProp').value.trim();
    const seg = document.getElementById('contatoSeg').value;
    const msg = document.getElementById('contatoMsg').value.trim();
    addRecord({
      dataHora: new Date().toLocaleString('pt-BR'),
      tipo: `CONTATO (${session.tipo.toUpperCase()})`,
      responsavel: nome,
      documento: session.documento,
      resumoLocal: `${prop} • ${seg} — "${msg}"`,
      contato: session.contato
    });
    st.textContent = 'Solicitação registrada com sua sessão.';
    st.classList.remove('err');
    e.target.reset();
    prefillContact();
  });

  // Painel admin oculto por padrão (apenas você libera com a chave)
  const panel = document.getElementById('adminPanel');
  const syncAdmin = () => panel?.classList.toggle('unlocked', localStorage.getItem(ADMIN_KEY) === 'true');
  document.getElementById('toggleAdminBtn')?.addEventListener('click', () => {
    if (localStorage.getItem(ADMIN_KEY) === 'true') { panel.scrollIntoView({ behavior: 'smooth' }); return; }
    const pass = window.prompt('Chave de acesso da administração:');
    if (pass === ADMIN_PASS) { localStorage.setItem(ADMIN_KEY, 'true'); syncAdmin(); }
    else if (pass !== null) window.alert('Chave incorreta.');
  });
  document.getElementById('lockAdminBtn')?.addEventListener('click', () => { localStorage.removeItem(ADMIN_KEY); syncAdmin(); });

  // Exportações
  document.getElementById('exportJsonBtn')?.addEventListener('click', () => {
    const b = new Blob([JSON.stringify(getRecords(), null, 2)], { type: 'application/json' });
    const u = URL.createObjectURL(b); const a = document.createElement('a'); a.href = u; a.download = 'dnd-agro.json'; a.click(); URL.revokeObjectURL(u);
  });
  document.getElementById('exportCsvBtn')?.addEventListener('click', () => {
    const rows = getRecords(); if (!rows.length) return;
    const cols = ['dataHora', 'tipo', 'responsavel', 'documento', 'resumoLocal', 'contato'];
    const csv = [cols.join(';'), ...rows.map(r => cols.map(c => `"${String(r[c] || '').replace(/"/g, '""')}"`).join(';'))].join('\n');
    const b = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const u = URL.createObjectURL(b); const a = document.createElement('a'); a.href = u; a.download = 'dnd-agro.csv'; a.click(); URL.revokeObjectURL(u);
  });

  renderHeaderAuth();
  renderRecords();
  prefillContact();
  syncAdmin();
});
