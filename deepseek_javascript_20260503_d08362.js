/**
 * MinhasFinanças - Sistema de Controle Financeiro
 * Versão modular com gráficos, metas, alertas e exportação
 */

// ===== MÓDULO DE DADOS =====
const DataModule = (function() {
    const STORAGE_KEY = 'financas_pro';
    
    const DEFAULT_ORCAMENTO = {
        salario: 700,
        fixos: 80,
        investimento: 140,
        reserva: 70,
        namorada: 100,
        pessoais: 100,
        lazer: 70,
        alimentacao: 140
    };
    
    let state = {
        orcamento: { ...DEFAULT_ORCAMENTO },
        gastos: [],
        reservaSaldo: 0,
        investimentos: [],
        metas: []
    };
    
    function load() {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
                const parsed = JSON.parse(saved);
                state = { ...state, ...parsed };
                if (!state.investimentos) state.investimentos = [];
                if (!state.metas) state.metas = [];
            }
        } catch(e) { console.warn(e); }
        return state;
    }
    
    function save() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
    
    function getState() { return state; }
    
    function addGasto(gasto) {
        state.gastos.push({ ...gasto, id: Date.now() });
        save();
        checkAlerts(gasto);
        return true;
    }
    
    function removeGasto(index) {
        state.gastos.splice(index, 1);
        save();
        return true;
    }
    
    function addInvestimento(inv) {
        state.investimentos.push({ ...inv, id: Date.now(), data: new Date().toISOString() });
        save();
        return true;
    }
    
    function addMeta(meta) {
        state.metas.push({ ...meta, id: Date.now(), atual: 0, dataCriacao: new Date().toISOString() });
        save();
        return true;
    }
    
    function updateMeta(id, novoValor) {
        const meta = state.metas.find(m => m.id === id);
        if (meta) {
            meta.atual = Math.min(meta.valor, meta.atual + novoValor);
            save();
            return true;
        }
        return false;
    }
    
    function deleteMeta(id) {
        state.metas = state.metas.filter(m => m.id !== id);
        save();
        return true;
    }
    
    function aportarReserva(valor) {
        state.reservaSaldo += valor;
        save();
        return true;
    }
    
    function updateOrcamento(novoOrc) {
        state.orcamento = { ...state.orcamento, ...novoOrc };
        save();
        return true;
    }
    
    function resetData() {
        state = {
            orcamento: { ...DEFAULT_ORCAMENTO },
            gastos: [],
            reservaSaldo: 0,
            investimentos: [],
            metas: []
        };
        save();
        return true;
    }
    
    function importData(data) {
        if (data.orcamento && data.gastos) {
            state = data;
            save();
            return true;
        }
        return false;
    }
    
    function exportData() {
        return JSON.stringify(state, null, 2);
    }
    
    function checkAlerts(gasto) {
        const categoria = gasto.categoria;
        const orcamento = state.orcamento;
        const orcKey = getOrcKeyByCategoria(categoria);
        
        if (orcKey && orcamento[orcKey]) {
            const gastosCategoria = state.gastos
                .filter(g => g.categoria === categoria)
                .reduce((sum, g) => sum + g.valor, 0);
            
            const pct = (gastosCategoria / orcamento[orcKey]) * 100;
            
            if (pct >= 90 && pct < 100) {
                UIModule.showAlert(`${categoria} atingiu ${Math.round(pct)}% do orçamento!`, 'warning');
            } else if (pct >= 100) {
                UIModule.showAlert(`⚠️ ALERTA: ${categoria} excedeu o orçamento em R$ ${(gastosCategoria - orcamento[orcKey]).toFixed(2)}!`, 'danger');
            }
        }
    }
    
    function getOrcKeyByCategoria(cat) {
        const map = {
            'Gastos Fixos': 'fixos',
            'Investimento': 'investimento',
            'Reserva Emergência': 'reserva',
            'Namorada': 'namorada',
            'Gastos Pessoais': 'pessoais',
            'Lazer': 'lazer',
            'Alimentação': 'alimentacao'
        };
        return map[cat];
    }
    
    return {
        load, save, getState, addGasto, removeGasto, addInvestimento,
        addMeta, updateMeta, deleteMeta, aportarReserva, updateOrcamento,
        resetData, importData, exportData, getOrcKeyByCategoria
    };
})();

// ===== MÓDULO DE UI/RENDERIZAÇÃO =====
const UIModule = (function() {
    let charts = { pie: null, compare: null };
    
    function updateAll() {
        updateSidebarInfo();
        updateDashboard();
        updateGastosTable();
        updateAnalise();
        updateMetas();
        updateInvestimentos();
        updateReserva();
        updateConfigForm();
        updateCharts();
        updateAlertas();
        updateSugestoes();
    }
    
    function updateSidebarInfo() {
        const state = DataModule.getState();
        const totalMes = getTotalGastosMes();
        document.getElementById('sb-sal').textContent = formatMoney(state.orcamento.salario);
        document.getElementById('sb-mes').textContent = getMesAno();
        document.getElementById('sb-gasto').textContent = formatMoney(totalMes);
        document.getElementById('top-chip').textContent = formatMoney(state.orcamento.salario) + ' / mês';
    }
    
    function updateDashboard() {
        const state = DataModule.getState();
        const o = state.orcamento;
        const totalGastos = getTotalGastosMes();
        const buf = getBufferValue();
        
        const cards = [
            { label: 'Salário', value: o.salario, color: 'green', accent: 'var(--green)' },
            { label: 'Investimento', value: o.investimento, color: 'green', accent: 'var(--green)' },
            { label: 'Reserva', value: o.reserva, color: 'blue', accent: 'var(--blue)' },
            { label: 'Namorada', value: o.namorada, color: 'pink', accent: 'var(--pink)' },
            { label: 'Gastos no Mês', value: totalGastos, color: 'amber', accent: 'var(--amber)' },
            { label: 'Buffer Restante', value: Math.max(0, buf), color: 'gray', accent: 'var(--gray)' }
        ];
        
        document.getElementById('dashboardCards').innerHTML = cards.map(c => `
            <div class="card">
                <div class="card-accent" style="background:${c.accent}"></div>
                <div class="card-label">${c.label}</div>
                <div class="card-value" style="color:var(--${c.color})">${formatMoney(c.value)}</div>
                <div class="card-sub">${c.label === 'Gastos no Mês' ? 'total deste mês' : 'planejado'}</div>
            </div>
        `).join('');
        
        // Budget bars
        const categories = [
            { label: 'Investimento', val: o.investimento, color: 'var(--green)' },
            { label: 'Buffer', val: Math.max(0, buf), color: 'var(--gray)' },
            { label: 'Namorada', val: o.namorada, color: 'var(--pink)' },
            { label: 'Gastos Pessoais', val: o.pessoais, color: 'var(--amber)' },
            { label: 'Reserva Emergência', val: o.reserva, color: 'var(--blue)' },
            { label: 'Gastos Fixos', val: o.fixos, color: '#8892A4' },
            { label: 'Lazer', val: o.lazer || 70, color: '#C792EA' },
            { label: 'Alimentação', val: o.alimentacao || 140, color: '#FF6B9D' }
        ];
        
        document.getElementById('budget-bars').innerHTML = categories.map(c => {
            const pct = Math.round((c.val / o.salario) * 100);
            return `
                <div class="budget-row">
                    <div class="budget-label">${c.label}</div>
                    <div class="budget-bar"><div class="budget-fill" style="width:${pct}%;background:${c.color}"></div></div>
                    <div class="budget-val">${formatMoney(c.val)}</div>
                    <div class="budget-pct">${pct}%</div>
                </div>
            `;
        }).join('');
        
        // Últimos gastos
        const gastos = [...DataModule.getState().gastos].reverse().slice(0, 5);
        const dashLista = document.getElementById('dash-gastos-lista');
        if (gastos.length === 0) {
            dashLista.innerHTML = '<div class="empty">Nenhum gasto registrado este mês.</div>';
        } else {
            dashLista.innerHTML = gastos.map(g => {
                const [fg, bg] = getCatStyle(g.categoria);
                return `
                    <div class="budget-row" style="margin-bottom:12px">
                        <div><div style="font-weight:600">${g.descricao}</div>
                        <span class="cat-badge" style="color:${fg};background:${bg}">${g.categoria}</span></div>
                        <div class="budget-val" style="color:var(--pink)">-${formatMoney(g.valor)}</div>
                    </div>
                `;
            }).join('');
        }
        
        // Metas no dashboard
        const metas = DataModule.getState().metas;
        const dashMetas = document.getElementById('dash-metas');
        if (metas.length === 0) {
            dashMetas.innerHTML = '<div class="empty">Nenhuma meta criada. Vá em "Metas" para começar!</div>';
        } else {
            dashMetas.innerHTML = metas.slice(0, 3).map(m => {
                const pct = (m.atual / m.valor) * 100;
                return `
                    <div style="margin-bottom:16px">
                        <div style="display:flex;justify-content:space-between;margin-bottom:6px">
                            <span style="font-weight:600">🎯 ${m.nome}</span>
                            <span class="budget-val">${formatMoney(m.atual)} / ${formatMoney(m.valor)}</span>
                        </div>
                        <div class="progress-bar"><div class="progress-fill" style="width:${pct}%;background:var(--green)"></div></div>
                    </div>
                `;
            }).join('');
        }
    }
    
    function updateGastosTable() {
        const state = DataModule.getState();
        const tbody = document.getElementById('gastos-tbody');
        const empty = document.getElementById('gastos-empty');
        const sorted = [...state.gastos].reverse();
        
        if (sorted.length === 0) {
            tbody.innerHTML = '';
            empty.style.display = 'block';
            return;
        }
        empty.style.display = 'none';
        
        tbody.innerHTML = sorted.map((g, i) => {
            const idx = state.gastos.length - 1 - i;
            const [fg, bg] = getCatStyle(g.categoria);
            return `
                <tr>
                    <td style="font-family:var(--mono);font-size:12px">${formatDate(g.data)}</td>
                    <td>${g.descricao}</td>
                    <td><span class="cat-badge" style="color:${fg};background:${bg}">${g.categoria}</span></td>
                    <td style="color:var(--pink);font-family:var(--mono);font-weight:600">-${formatMoney(g.valor)}</td>
                    <td><button class="btn btn-danger" style="padding:6px 12px;font-size:12px" onclick="window.app.removeGasto(${idx})">✕</button></td>
                </tr>
            `;
        }).join('');
    }
    
    function updateAnalise() {
        const state = DataModule.getState();
        const gastosMes = getGastosMes();
        const o = state.orcamento;
        const total = gastosMes.reduce((s, g) => s + g.valor, 0);
        
        // Diagnóstico
        const diags = [];
        if (total === 0) {
            diags.push({ type: 'tip', icon: '💡', title: 'Comece a registrar seus gastos', body: 'Registre suas despesas para receber análises personalizadas!' });
        }
        
        const categories = ['Gastos Fixos', 'Investimento', 'Reserva Emergência', 'Namorada', 'Gastos Pessoais', 'Lazer', 'Alimentação'];
        let hasOver = false;
        categories.forEach(cat => {
            const orcKey = DataModule.getOrcKeyByCategoria(cat);
            const planejado = orcKey ? o[orcKey] || 0 : 0;
            const gasto = gastosMes.filter(g => g.categoria === cat).reduce((s, g) => s + g.valor, 0);
            if (gasto > planejado && planejado > 0) {
                hasOver = true;
                diags.push({ type: 'warn', icon: '⚠️', title: `${cat} estourou o orçamento`, body: `Planejado: ${formatMoney(planejado)} | Gasto: ${formatMoney(gasto)} | Excesso: ${formatMoney(gasto - planejado)}` });
            }
        });
        
        if (!hasOver && total > 0) {
            diags.push({ type: 'good', icon: '✅', title: 'Parabéns!', body: 'Você está dentro do orçamento em todas as categorias. Continue assim!' });
        }
        
        document.getElementById('diagnostico').innerHTML = diags.map(d => `
            <div class="insight-card ${d.type}" style="background:var(--bg3);border-radius:var(--radius-sm);padding:16px;margin-bottom:12px;border-left:3px solid ${d.type === 'warn' ? 'var(--amber)' : d.type === 'good' ? 'var(--green)' : 'var(--purple)'}">
                <div style="font-weight:700;margin-bottom:6px">${d.icon} ${d.title}</div>
                <div style="font-size:13px;color:var(--gray)">${d.body}</div>
            </div>
        `).join('');
    }
    
    function updateMetas() {
        const state = DataModule.getState();
        const container = document.getElementById('metas-list');
        
        if (state.metas.length === 0) {
            container.innerHTML = '<div class="empty">Nenhuma meta criada. Crie sua primeira meta acima!</div>';
            return;
        }
        
        container.innerHTML = state.metas.map(m => {
            const pct = (m.atual / m.valor) * 100;
            const restante = m.valor - m.atual;
            return `
                <div class="meta-item">
                    <div class="meta-header">
                        <span class="meta-nome">🎯 ${m.nome}</span>
                        <span class="meta-valor">${formatMoney(m.atual)} / ${formatMoney(m.valor)}</span>
                    </div>
                    <div class="meta-progress">
                        <div class="progress-label"><span>Progresso</span><span>${pct.toFixed(1)}%</span></div>
                        <div class="progress-bar"><div class="progress-fill" style="width:${pct}%;background:var(--green)"></div></div>
                    </div>
                    <div class="meta-actions">
                        <input type="number" id="aport-meta-${m.id}" placeholder="Aportar R$" class="inp" style="width:120px">
                        <button class="btn btn-primary" onclick="window.app.aportarMeta(${m.id})">+ Aportar</button>
                        <button class="btn btn-danger" onclick="window.app.deleteMeta(${m.id})">🗑️ Excluir</button>
                    </div>
                    ${restante > 0 ? `<div style="margin-top:10px;font-size:12px;color:var(--gray)">Faltam ${formatMoney(restante)} para completar a meta!</div>` : '<div style="margin-top:10px;color:var(--green)">🎉 Meta alcançada! Parabéns!</div>'}
                </div>
            `;
        }).join('');
    }
    
    function updateInvestimentos() {
        const state = DataModule.getState();
        const invs = state.investimentos;
        const total = invs.reduce((s, i) => s + i.valor, 0);
        
        const porTipo = {};
        invs.forEach(i => {
            if (!porTipo[i.tipo]) porTipo[i.tipo] = 0;
            porTipo[i.tipo] += i.valor;
        });
        
        const tipoLabels = { RF: 'Renda Fixa', FII: 'Fundos Imobiliários', Acao: 'Ações' };
        
        document.getElementById('investimentos-list')..innerHTML = `
            <div style="margin-bottom:20px">
                <div style="display:flex;justify-content:space-between;padding:12px 0;border-bottom:1px solid var(--border)">
                    <span style="font-weight:700">Total Investido</span>
                    <span style="font-size:24px;font-weight:800;color:var(--green)">${formatMoney(total)}</span>
                </div>
                ${Object.entries(porTipo).map(([tipo, val]) => `
                    <div style="display:flex;justify-content:space-between;padding:10px 0">
                        <span>${tipoLabels[tipo] || tipo}</span>
                        <span style="font-family:var(--mono)">${formatMoney(val)}</span>
                    </div>
                `).join('')}
            </div>
        `;
        
        // Projeção
        const rfTotal = porTipo.RF || 0;
        const fiiTotal = porTipo.FII || 0;
        const projecao = [];
        let rf = rfTotal, fii = fiiTotal;
        for (let i = 0; i < 12; i++) {
            rf = rf * 1.0083 + (state.orcamento.investimento * 0.6);
            fii = fii * 1.01 + (state.orcamento.investimento * 0.3);
            projecao.push({ mes: i + 1, rf, fii, total: rf + fii });
        }
        
        document.getElementById('projecao-investimentos').innerHTML = `
            <div style="overflow-x:auto">
                <table class="data-table">
                    <thead><tr><th>Mês</th><th>Renda Fixa</th><th>FIIs</th><th>Total</th></tr></thead>
                    <tbody>
                        ${projecao.map(p => `
                            <tr>
                                <td>${p.mes}</td>
                                <td>${formatMoney(p.rf)}</td>
                                <td>${formatMoney(p.fii)}</td>
                                <td style="color:var(--green);font-weight:700">${formatMoney(p.total)}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
            <div style="margin-top:16px;font-size:12px;color:var(--gray);text-align:center">
                * Projeção com rendimento estimado: RF 10% a.a. | FIIs 12% a.a.
            </div>
        `;
        
        document.getElementById('inv-dicas').innerHTML = `
            <div class="tip-card" style="background:var(--bg3);padding:16px;border-radius:var(--radius-sm);margin-bottom:12px">
                <div style="font-weight:700;margin-bottom:8px">📌 Comece pelo básico</div>
                <div style="font-size:13px;color:var(--gray)">Tesouro Selic e CDBs com liquidez diária são ideais para iniciantes. São seguros e rendem mais que poupança.</div>
            </div>
            <div class="tip-card" style="background:var(--bg3);padding:16px;border-radius:var(--radius-sm);margin-bottom:12px">
                <div style="font-weight:700;margin-bottom:8px">🏢 FIIs para renda passiva</div>
                <div style="font-size:13px;color:var(--gray)">Fundos Imobiliários pagam dividendos mensais isentos de IR. MXRF11 é uma boa porta de entrada.</div>
            </div>
            <div class="tip-card" style="background:var(--bg3);padding:16px;border-radius:var(--radius-sm)">
                <div style="font-weight:700;margin-bottom:8px">⚡ Pague-se primeiro</div>
                <div style="font-size:13px;color:var(--gray)">No dia do salário, transfira o valor dos investimentos antes de qualquer gasto. O hábito é mais importante que o valor.</div>
            </div>
        `;
    }
    
    function updateReserva() {
        const state = DataModule.getState();
        const saldo = state.reservaSaldo;
        const meta1 = 700;
        const meta2 = 2100;
        
        const pct1 = Math.min(100, (saldo / meta1) * 100);
        const pct2 = Math.min(100, (saldo / meta2) * 100);
        
        document.getElementById('r-bar1').style.width = pct1 + '%';
        document.getElementById('r-bar2').style.width = pct2 + '%';
        document.getElementById('r-meta1-pct').textContent = pct1.toFixed(1) + '%';
        document.getElementById('r-meta2-pct').textContent = pct2.toFixed(1) + '%';
        document.getElementById('r-saldo').textContent = formatMoney(saldo);
        
        let proj = saldo;
        const meses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
        document.getElementById('reserva-proj').innerHTML = `
            <div style="overflow-x:auto">
                <table class="data-table">
                    <thead><tr><th>Mês</th><th>Aporte</th><th>Saldo</th><th>Status</th></tr></thead>
                    <tbody>
                        ${meses.map(m => {
                            proj += 70;
                            const status = proj >= 2100 ? '✅ Meta 2' : proj >= 700 ? '✅ Meta 1' : `Faltam ${formatMoney(700 - proj)}`;
                            return `<tr><td>${m}</td><td>+R$70</td><td>${formatMoney(proj)}</td><td style="color:${proj >= 700 ? 'var(--green)' : 'var(--amber)'}">${status}</td></tr>`;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }
    
    function updateConfigForm() {
        const state = DataModule.getState();
        const fields = [
            { key: 'salario', label: '💰 Salário Mensal', value: state.orcamento.salario },
            { key: 'fixos', label: '🏠 Gastos Fixos', value: state.orcamento.fixos },
            { key: 'investimento', label: '📈 Investimento', value: state.orcamento.investimento },
            { key: 'reserva', label: '🛡️ Reserva', value: state.orcamento.reserva },
            { key: 'namorada', label: '💕 Namorada', value: state.orcamento.namorada },
            { key: 'pessoais', label: '🪮 Gastos Pessoais', value: state.orcamento.pessoais },
            { key: 'lazer', label: '🎬 Lazer', value: state.orcamento.lazer || 70 },
            { key: 'alimentacao', label: '🍔 Alimentação', value: state.orcamento.alimentacao || 140 }
        ];
        
        document.getElementById('config-fields').innerHTML = fields.map(f => `
            <div>
                <label style="font-size:13px;color:var(--gray);display:block;margin-bottom:6px">${f.label}</label>
                <input class="inp" type="number" id="cfg-${f.key}" value="${f.value}" step="0.01" min="0">
            </div>
        `).join('');
    }
    
    function updateCharts() {
        const gastosMes = getGastosMes();
        const o = DataModule.getState().orcamento;
        
        // Pie Chart - Distribuição
        const categories = ['Gastos Fixos', 'Investimento', 'Reserva Emergência', 'Namorada', 'Gastos Pessoais', 'Lazer', 'Alimentação'];
        const valores = categories.map(cat => 
            gastosMes.filter(g => g.categoria === cat).reduce((s, g) => s + g.valor, 0)
        );
        
        const ctxPie = document.getElementById('pieChart').getContext('2d');
        if (charts.pie) charts.pie.destroy();
        charts.pie = new Chart(ctxPie, {
            type: 'doughnut',
            data: { labels: categories, datasets: [{ data: valores, backgroundColor: ['#8892A4', '#00E5A0', '#4D9FFF', '#FF6B9D', '#FFB347', '#C792EA', '#FF5370'] }] },
            options: { responsive: true, maintainAspectRatio: true, plugins: { legend: { position: 'bottom', labels: { color: '#F0F4FF' } } } }
        });
        
        // Compare Chart - Mês atual vs anterior
        const mesAtual = getGastosMes();
        const mesAnterior = getGastosMesAnterior();
        const totalAtual = mesAtual.reduce((s, g) => s + g.valor, 0);
        const totalAnterior = mesAnterior.reduce((s, g) => s + g.valor, 0);
        
        const ctxCompare = document.getElementById('compareChart').getContext('2d');
        if (charts.compare) charts.compare.destroy();
        charts.compare = new Chart(ctxCompare, {
            type: 'bar',
            data: { labels: ['Mês Anterior', 'Mês Atual'], datasets: [{ label: 'Total de Gastos', data: [totalAnterior, totalAtual], backgroundColor: ['#8892A4', '#FF6B9D'], borderRadius: 8 }] },
            options: { responsive: true, maintainAspectRatio: true, plugins: { legend: { labels: { color: '#F0F4FF' } } } }
        });
    }
    
    function updateAlertas() {
        const state = DataModule.getState();
        const gastosMes = getGastosMes();
        const alerts = [];
        
        // Verificar categorias estouradas
        const categories = ['Gastos Fixos', 'Investimento', 'Reserva Emergência', 'Namorada', 'Gastos Pessoais', 'Lazer', 'Alimentação'];
        categories.forEach(cat => {
            const orcKey = DataModule.getOrcKeyByCategoria(cat);
            const planejado = orcKey ? state.orcamento[orcKey] || 0 : 0;
            const gasto = gastosMes.filter(g => g.categoria === cat).reduce((s, g) => s + g.valor, 0);
            if (gasto > planejado && planejado > 0) {
                alerts.push({ type: 'danger', message: `${cat}: R$ ${(gasto - planejado).toFixed(2)} acima do orçamento!` });
            } else if (gasto > planejado * 0.9 && gasto <= planejado) {
                alerts.push({ type: 'warning', message: `${cat}: atingiu ${Math.round((gasto / planejado) * 100)}% do orçamento.` });
            }
        });
        
        // Reserva baixa
        if (state.reservaSaldo < 700) {
            alerts.push({ type: 'warning', message: `Reserva de emergência abaixo de 1 salário (${formatMoney(state.reservaSaldo)}). Priorize completar a meta!` });
        }
        
        const container = document.getElementById('alertContainer');
        if (alerts.length === 0) {
            container.innerHTML = '';
            return;
        }
        
        container.innerHTML = alerts.map(a => `
            <div class="alert alert-${a.type === 'danger' ? 'warning' : 'success'}">
                <span class="alert-icon">${a.type === 'danger' ? '⚠️' : 'ℹ️'}</span>
                <div class="alert-content">${a.message}</div>
            </div>
        `).join('');
    }
    
    function updateSugestoes() {
        const state = DataModule.getState();
        const gastosMes = getGastosMes();
        const sugestoes = [];
        
        // Sugestões baseadas em padrões
        const gastoAlimentacao = gastosMes.filter(g => g.categoria === 'Alimentação').reduce((s, g) => s + g.valor, 0);
        if (gastoAlimentacao > (state.orcamento.alimentacao || 140)) {
            sugestoes.push('🍔 Seus gastos com alimentação estão altos. Tente cozinhar mais em casa e reduzir delivery.');
        }
        
        const gastoLazer = gastosMes.filter(g => g.categoria === 'Lazer').reduce((s, g) => s + g.valor, 0);
        if (gastoLazer > 100) {
            sugestoes.push('🎬 Que tal trocar uma saída por um programa em casa? Você pode economizar R$50+ por semana.');
        }
        
        if (state.metas.length === 0) {
            sugestoes.push('🎯 Crie uma meta financeira! Ter um objetivo claro ajuda a manter o foco nos gastos.');
        }
        
        if (state.investimentos.length === 0) {
            sugestoes.push('📈 Comece a investir! Mesmo R$50/mês fazem diferença no longo prazo.');
        }
        
        if (sugestoes.length === 0) {
            sugestoes.push('💪 Você está no caminho certo! Continue registrando seus gastos e acompanhando suas metas.');
        }
        
        document.getElementById('sugestoes').innerHTML = sugestoes.map(s => `
            <div style="background:var(--bg3);border-radius:var(--radius-sm);padding:14px;margin-bottom:10px;border-left:3px solid var(--purple)">
                💡 ${s}
            </div>
        `).join('');
    }
    
    function showToast(message, type = 'success') {
        const toast = document.getElementById('toast');
        toast.textContent = message;
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 3000);
    }
    
    function showAlert(message, type = 'warning') {
        showToast(message, type);
        const container = document.getElementById('alertContainer');
        const alertDiv = document.createElement('div');
        alertDiv.className = `alert alert-${type === 'danger' ? 'warning' : 'success'}`;
        alertDiv.innerHTML = `<span class="alert-icon">⚠️</span><div class="alert-content">${message}</div>`;
        container.prepend(alertDiv);
        setTimeout(() => alertDiv.remove(), 5000);
    }
    
    function showConfirm(title, message, onConfirm) {
        const modal = document.getElementById('confirmModal');
        document.getElementById('modal-title').textContent = title;
        document.getElementById('modal-message').textContent = message;
        
        const confirmBtn = document.getElementById('modalConfirm');
        const cancelBtn = document.getElementById('modalCancel');
        
        const handler = () => {
            onConfirm();
            modal.classList.remove('active');
            confirmBtn.removeEventListener('click', handler);
            cancelBtn.removeEventListener('click', cancelHandler);
        };
        
        const cancelHandler = () => {
            modal.classList.remove('active');
            confirmBtn.removeEventListener('click', handler);
            cancelBtn.removeEventListener('click', cancelHandler);
        };
        
        confirmBtn.addEventListener('click', handler);
        cancelBtn.addEventListener('click', cancelHandler);
        
        modal.classList.add('active');
    }
    
    return {
        updateAll, updateSidebarInfo, updateDashboard, updateGastosTable,
        updateAnalise, updateMetas, updateInvestimentos, updateReserva,
        updateConfigForm, updateCharts, showToast, showAlert, showConfirm
    };
})();

// ===== FUNÇÕES AUXILIARES =====
function formatMoney(value) {
    return 'R$ ' + value.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function formatDate(dateStr) {
    if (!dateStr) return '—';
    const [y, m, d] = dateStr.split('-');
    return `${d}/${m}/${y}`;
}

function getMesAtual() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function getMesAnterior() {
    const now = new Date();
    now.setMonth(now.getMonth() - 1);
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function getMesAno() {
    const now = new Date();
    return now.toLocaleString('pt-BR', { month: 'short', year: '2-digit' });
}

function getTotalGastosMes() {
    const mesAtual = getMesAtual();
    return DataModule.getState().gastos
        .filter(g => g.data && g.data.startsWith(mesAtual))
        .reduce((s, g) => s + g.valor, 0);
}

function getGastosMes() {
    const mesAtual = getMesAtual();
    return DataModule.getState().gastos.filter(g => g.data && g.data.startsWith(mesAtual));
}

function getGastosMesAnterior() {
    const mesAnterior = getMesAnterior();
    return DataModule.getState().gastos.filter(g => g.data && g.data.startsWith(mesAnterior));
}

function getBufferValue() {
    const state = DataModule.getState();
    const o = state.orcamento;
    const totalGastos = getTotalGastosMes();
    const gastosCategorizados = getGastosMes().reduce((acc, g) => {
        acc[g.categoria] = (acc[g.categoria] || 0) + g.valor;
        return acc;
    }, {});
    
    const gastoBuffer = gastosCategorizados['Buffer'] || 0;
    const planejadoBuffer = Math.max(0, o.salario - o.fixos - o.investimento - o.reserva - o.namorada - o.pessoais - (o.lazer || 70) - (o.alimentacao || 140));
    
    return planejadoBuffer - gastoBuffer;
}

function getCatStyle(cat) {
    const styles = {
        'Gastos Fixos': ['#8892A4', 'rgba(136,146,164,.15)'],
        'Investimento': ['#00E5A0', 'rgba(0,229,160,.12)'],
        'Reserva Emergência': ['#4D9FFF', 'rgba(77,159,255,.12)'],
        'Namorada': ['#FF6B9D', 'rgba(255,107,157,.12)'],
        'Gastos Pessoais': ['#FFB347', 'rgba(255,179,71,.12)'],
        'Lazer': ['#C792EA', 'rgba(199,146,234,.12)'],
        'Alimentação': ['#FF5370', 'rgba(255,83,112,.12)'],
        'Buffer': ['#8892A4', 'rgba(136,146,164,.12)']
    };
    return styles[cat] || ['#8892A4', 'rgba(136,146,164,.12)'];
}

// ===== CONTROLLER / EXPOSIÇÃO GLOBAL =====
const AppController = (function() {
    function init() {
        DataModule.load();
        UIModule.updateAll();
        setupEventListeners();
        document.getElementById('g-data').valueAsDate = new Date();
    }
    
    function setupEventListeners() {
        // Navegação
        document.querySelectorAll('.nav-item').forEach(btn => {
            btn.addEventListener('click', () => {
                const page = btn.dataset.page;
                document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
                document.getElementById(`sec-${page}`).classList.add('active');
                document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
                btn.classList.add('active');
                
                const titles = {
                    dashboard: { title: 'Dashboard', sub: 'Visão geral do seu planejamento financeiro' },
                    gastos: { title: 'Gastos', sub: 'Registre todas as suas despesas' },
                    analise: { title: 'Análise', sub: 'Entenda onde seu dinheiro vai' },
                    metas: { title: 'Metas', sub: 'Acompanhe seus objetivos financeiros' },
                    investimentos: { title: 'Investimentos', sub: 'Gerencie sua carteira' },
                    reserva: { title: 'Reserva', sub: 'Sua proteção financeira' },
                    config: { title: 'Configurações', sub: 'Personalize seu orçamento' }
                };
                document.getElementById('page-title').textContent = titles[page]?.title || 'Dashboard';
                document.getElementById('page-sub').textContent = titles[page]?.sub || '';
                
                if (page === 'analise') UIModule.updateCharts();
                UIModule.updateAll();
            });
        });
        
        // Menu mobile
        const menuToggle = document.getElementById('menuToggle');
        const sidebar = document.getElementById('sidebar');
        const sidebarClose = document.getElementById('sidebarClose');
        const overlay = document.getElementById('sidebarOverlay');
        
        function closeMenu() {
            sidebar.classList.remove('open');
            overlay.style.display = 'none';
        }
        
        function openMenu() {
            sidebar.classList.add('open');
            overlay.style.display = 'block';
        }
        
        menuToggle?.addEventListener('click', openMenu);
        sidebarClose?.addEventListener('click', closeMenu);
        overlay?.addEventListener('click', closeMenu);
        
        // Export/Import
        document.getElementById('exportBtn')?.addEventListener('click', () => {
            const data = DataModule.exportData();
            const blob = new Blob([data], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `financas_${new Date().toISOString().split('T')[0]}.json`;
            a.click();
            URL.revokeObjectURL(url);
            UIModule.showToast('📁 Dados exportados com sucesso!');
        });
        
        document.getElementById('importBtn')?.addEventListener('click', () => {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = 'application/json';
            input.onchange = (e) => {
                const file = e.target.files[0];
                const reader = new FileReader();
                reader.onload = (ev) => {
                    try {
                        const data = JSON.parse(ev.target.result);
                        if (DataModule.importData(data)) {
                            UIModule.updateAll();
                            UIModule.showToast('📥 Dados importados com sucesso!');
                        } else {
                            UIModule.showToast('❌ Arquivo inválido!', 'error');
                        }
                    } catch {
                        UIModule.showToast('❌ Erro ao ler o arquivo!', 'error');
                    }
                };
                reader.readAsText(file);
            };
            input.click();
        });
    }
    
    // Actions expostas globalmente
    window.app = {
        addGasto: () => {
            const data = document.getElementById('g-data').value;
            const desc = document.getElementById('g-desc').value.trim();
            const cat = document.getElementById('g-cat').value;
            const valor = parseFloat(document.getElementById('g-val').value);
            const obs = document.getElementById('g-obs').value;
            
            if (!desc || !cat || isNaN(valor) || valor <= 0) {
                UIModule.showToast('⚠️ Preencha todos os campos corretamente!', 'error');
                return;
            }
            
            DataModule.addGasto({ data, descricao: desc, categoria: cat, valor, obs });
            document.getElementById('g-desc').value = '';
            document.getElementById('g-val').value = '';
            document.getElementById('g-obs').value = '';
            document.getElementById('g-cat').value = '';
            UIModule.showToast('✅ Gasto adicionado com sucesso!');
            UIModule.updateAll();
        },
        
        removeGasto: (index) => {
            UIModule.showConfirm('Excluir Gasto', 'Tem certeza que deseja excluir este gasto? Esta ação não pode ser desfeita.', () => {
                DataModule.removeGasto(index);
                UIModule.showToast('🗑️ Gasto removido');
                UIModule.updateAll();
            });
        },
        
        addMeta: () => {
            const nome = document.getElementById('meta-nome').value.trim();
            const valor = parseFloat(document.getElementById('meta-valor').value);
            
            if (!nome || isNaN(valor) || valor <= 0) {
                UIModule.showToast('⚠️ Preencha nome e valor da meta!', 'error');
                return;
            }
            
            DataModule.addMeta({ nome, valor });
            document.getElementById('meta-nome').value = '';
            document.getElementById('meta-valor').value = '';
            UIModule.showToast('🎯 Meta criada com sucesso!');
            UIModule.updateAll();
        },
        
        aportarMeta: (id) => {
            const input = document.getElementById(`aport-meta-${id}`);
            const valor = parseFloat(input.value);
            if (isNaN(valor) || valor <= 0) {
                UIModule.showToast('⚠️ Digite um valor válido!', 'error');
                return;
            }
            DataModule.updateMeta(id, valor);
            input.value = '';
            UIModule.showToast(`💰 R$ ${valor.toFixed(2)} aportado na meta!`);
            UIModule.updateAll();
        },
        
        deleteMeta: (id) => {
            UIModule.showConfirm('Excluir Meta', 'Tem certeza que deseja excluir esta meta?', () => {
                DataModule.deleteMeta(id);
                UIModule.showToast('🗑️ Meta removida');
                UIModule.updateAll();
            });
        },
        
        addInvestimento: () => {
            const tipo = document.getElementById('inv-tipo').value;
            const valor = parseFloat(document.getElementById('inv-valor').value);
            
            if (isNaN(valor) || valor <= 0) {
                UIModule.showToast('⚠️ Digite um valor válido!', 'error');
                return;
            }
            
            DataModule.addInvestimento({ tipo, valor });
            document.getElementById('inv-valor').value = '';
            UIModule.showToast(`📈 R$ ${valor.toFixed(2)} investido em ${tipo === 'RF' ? 'Renda Fixa' : tipo === 'FII' ? 'FIIs' : 'Ações'}!`);
            UIModule.updateAll();
        },
        
        aportarReserva: () => {
            const valor = parseFloat(document.getElementById('r-aportar').value);
            if (isNaN(valor) || valor <= 0) {
                UIModule.showToast('⚠️ Digite um valor válido!', 'error');
                return;
            }
            DataModule.aportarReserva(valor);
            document.getElementById('r-aportar').value = '';
            UIModule.showToast(`🛡️ R$ ${valor.toFixed(2)} adicionado à reserva!`);
            UIModule.updateAll();
        },
        
        saveConfig: () => {
            const keys = ['salario', 'fixos', 'investimento', 'reserva', 'namorada', 'pessoais', 'lazer', 'alimentacao'];
            const updates = {};
            keys.forEach(key => {
                const val = parseFloat(document.getElementById(`cfg-${key}`).value);
                if (!isNaN(val) && val >= 0) updates[key] = val;
            });
            DataModule.updateOrcamento(updates);
            UIModule.showToast('⚙️ Configurações salvas!');
            UIModule.updateAll();
        },
        
        resetData: () => {
            UIModule.showConfirm('Resetar Dados', 'ATENÇÃO: Isso apagará TODOS os seus dados (gastos, metas, investimentos). Tem certeza?', () => {
                DataModule.resetData();
                UIModule.updateAll();
                UIModule.showToast('🔄 Dados resetados com sucesso!');
            });
        }
    };
    
    return { init };
})();

// Inicialização
document.addEventListener('DOMContentLoaded', () => AppController.init());