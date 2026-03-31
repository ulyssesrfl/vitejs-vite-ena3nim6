// ============================================================
// TRILHA APP — v2
// Motor de navegação + UI de grafo + dados mock (swap por Supabase)
// ============================================================

import { useState, useEffect, useCallback } from "react"
import {
  proximasOpcoes,
  conteudosSugeridos,
  atualizarPreferencias,
} from "./engine"

// ─── DESIGN TOKENS ──────────────────────────────────────────
const C = {
  bg:          "#0B0F14",
  surface:     "#131920",
  card:        "#1A2130",
  border:      "#252E3D",
  borderHover: "#3A4A5E",
  amber:       "#F0A500",
  amberDim:    "rgba(240,165,0,0.10)",
  green:       "#3FB950",
  greenDim:    "rgba(63,185,80,0.10)",
  teal:        "#39C5CF",
  purple:      "#A371F7",
  coral:       "#E05C5C",
  text:        "#DDE6F0",
  muted:       "#6E7E94",
  faint:       "#252E3D",
}

const FONT = { display: "'Fraunces', Georgia, serif", body: "'DM Sans', sans-serif" }

const GLOBAL_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,wght@0,300;0,400;0,700;1,300&family=DM+Sans:wght@300;400;500&display=swap');
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  html { scroll-behavior: smooth; }
  body { background: ${C.bg}; color: ${C.text}; font-family: ${FONT.body}; -webkit-font-smoothing: antialiased; }
  ::-webkit-scrollbar { width: 4px; } ::-webkit-scrollbar-thumb { background: ${C.border}; border-radius: 2px; }
  @keyframes fadeUp   { from { opacity:0; transform:translateY(14px) } to { opacity:1; transform:translateY(0) } }
  @keyframes fadeIn   { from { opacity:0 } to { opacity:1 } }
  @keyframes pulse    { 0%,100%{transform:scale(1);opacity:1} 50%{transform:scale(1.18);opacity:.6} }
  @keyframes slideIn  { from { opacity:0; transform:translateX(20px) } to { opacity:1; transform:translateX(0) } }
  .fade-up  { animation: fadeUp  .4s ease both; }
  .fade-in  { animation: fadeIn  .3s ease both; }
  .slide-in { animation: slideIn .35s ease both; }
`

// ─── BANCO DE DADOS MOCK ─────────────────────────────────────
// Estrutura idêntica ao Supabase. Troque estas funções por
// chamadas reais quando o banco estiver configurado.
// Padrão: async para facilitar a troca posterior.

const MOCK_NOS = [
  // DIAGNÓSTICO INICIAL
  { id:"diag-01", titulo:"Onde você está agora?",     descricao:"Diagnóstico para personalizar sua trilha",  tipo:"diagnostico", fase:"inicio",      condicoes_entrada:{},                         obrigatorio:true  },

  // RAMO: EXPLORANDO
  { id:"ex-01",   titulo:"Por que empreender?",        descricao:"Clareza de propósito e motivação real",    tipo:"aprendizado", fase:"inicio",      condicoes_entrada:{ perfil:["explorando","ideia"] }, obrigatorio:false },
  { id:"ex-02",   titulo:"Identificando problemas",    descricao:"Como enxergar oportunidades no cotidiano", tipo:"aprendizado", fase:"inicio",      condicoes_entrada:{ perfil:["explorando","ideia"], requer:["ex-01"] }, obrigatorio:false },
  { id:"ex-03",   titulo:"De onde vêm boas ideias",    descricao:"Padrões de inovação que qualquer um pode usar", tipo:"aprendizado", fase:"inicio", condicoes_entrada:{ perfil:["explorando","ideia"], requer:["ex-01"] }, obrigatorio:false },

  // RAMO: TENHO IDEIA
  { id:"id-01",   titulo:"Validação do problema",      descricao:"Confirmar que o problema é real e urgente",tipo:"aprendizado", fase:"inicio",      condicoes_entrada:{ perfil:["ideia","validando"] },  obrigatorio:false },
  { id:"id-02",   titulo:"Pesquisa de mercado",        descricao:"Entender quem tem esse problema",          tipo:"aprendizado", fase:"descoberta",  condicoes_entrada:{ perfil:["ideia","validando"], requer:["id-01"] }, obrigatorio:false },
  { id:"id-03",   titulo:"Primeiras entrevistas",      descricao:"Conversar com potenciais clientes",        tipo:"aprendizado", fase:"descoberta",  condicoes_entrada:{ perfil:["ideia","validando"], requer:["id-01"] }, obrigatorio:false },
  { id:"id-04",   titulo:"MVP conceitual",             descricao:"A menor versão possível da sua ideia",     tipo:"aprendizado", fase:"descoberta",  condicoes_entrada:{ perfil:["ideia","validando"], requer:["id-02","id-03"] }, obrigatorio:false },

  // RAMO: JÁ VENDE
  { id:"vd-01",   titulo:"Métricas de tração",         descricao:"O que medir quando você tem clientes",     tipo:"aprendizado", fase:"tracao",      condicoes_entrada:{ perfil:["vendendo","escalando"] }, obrigatorio:false },
  { id:"vd-02",   titulo:"Canal de aquisição",         descricao:"Como seus clientes te encontram",          tipo:"aprendizado", fase:"tracao",      condicoes_entrada:{ perfil:["vendendo","escalando"] }, obrigatorio:false },
  { id:"vd-03",   titulo:"Retenção e LTV",             descricao:"Manter clientes custa 5x menos que adquirir",tipo:"aprendizado",fase:"tracao",    condicoes_entrada:{ perfil:["vendendo","escalando"], requer:["vd-01"] }, obrigatorio:false },
  { id:"vd-04",   titulo:"Primeiro time",              descricao:"Quando e quem trazer para a jornada",      tipo:"aprendizado", fase:"crescimento", condicoes_entrada:{ perfil:["vendendo","escalando"], requer:["vd-02"] }, obrigatorio:false },

  // CONVERGÊNCIA FINAL (todos chegam aqui)
  { id:"dest-01", titulo:"Modelo de negócio",          descricao:"Como você vai ganhar dinheiro com isso",   tipo:"aprendizado", fase:"descoberta",  condicoes_entrada:{},                         obrigatorio:false },
  { id:"dest-02", titulo:"Empresa sustentável",        descricao:"Opera sozinha, gera valor, tem futuro",    tipo:"destino",     fase:"crescimento", condicoes_entrada:{},                         obrigatorio:false },
]

const MOCK_CONEXOES = [
  // Do diagnóstico para os ramos
  { id:"c01", no_origem:"diag-01", no_destino:"ex-01",   gatilho:"explorando", peso:1 },
  { id:"c02", no_origem:"diag-01", no_destino:"id-01",   gatilho:"ideia",      peso:1 },
  { id:"c03", no_origem:"diag-01", no_destino:"vd-01",   gatilho:"vendendo",   peso:1 },
  { id:"c04", no_origem:"diag-01", no_destino:"vd-02",   gatilho:"vendendo",   peso:1 },
  // Progressão interna dos ramos
  { id:"c05", no_origem:"ex-01",   no_destino:"ex-02",   gatilho:"concluido",  peso:1 },
  { id:"c06", no_origem:"ex-01",   no_destino:"ex-03",   gatilho:"concluido",  peso:1 },
  { id:"c07", no_origem:"ex-02",   no_destino:"id-01",   gatilho:"concluido",  peso:1 },
  { id:"c08", no_origem:"ex-03",   no_destino:"id-01",   gatilho:"concluido",  peso:1 },
  { id:"c09", no_origem:"id-01",   no_destino:"id-02",   gatilho:"concluido",  peso:2 },
  { id:"c10", no_origem:"id-01",   no_destino:"id-03",   gatilho:"concluido",  peso:1 },
  { id:"c11", no_origem:"id-02",   no_destino:"id-04",   gatilho:"concluido",  peso:1 },
  { id:"c12", no_origem:"id-03",   no_destino:"id-04",   gatilho:"concluido",  peso:1 },
  // Convergência para modelo de negócio
  { id:"c13", no_origem:"id-04",   no_destino:"dest-01", gatilho:"concluido",  peso:1 },
  { id:"c14", no_origem:"vd-01",   no_destino:"dest-01", gatilho:"concluido",  peso:1 },
  { id:"c15", no_origem:"vd-03",   no_destino:"dest-01", gatilho:"concluido",  peso:1 },
  { id:"c16", no_origem:"vd-04",   no_destino:"dest-02", gatilho:"concluido",  peso:1 },
  { id:"c17", no_origem:"dest-01", no_destino:"vd-01",   gatilho:"concluido",  peso:1 },
  { id:"c18", no_origem:"dest-01", no_destino:"vd-02",   gatilho:"concluido",  peso:1 },
  { id:"c19", no_origem:"vd-02",   no_destino:"vd-04",   gatilho:"concluido",  peso:1 },
]

const MOCK_CONTEUDOS = {
  "diag-01": [
    { id:"d1a", no_id:"diag-01", titulo:"Estou explorando possibilidades",  descricao:"Ainda buscando qual problema quero resolver",  formato:"exercicio", tempo_min:15 },
    { id:"d1b", no_id:"diag-01", titulo:"Tenho uma ideia, quero validar",   descricao:"Já sei o problema, preciso confirmar a solução",formato:"exercicio", tempo_min:15 },
    { id:"d1c", no_id:"diag-01", titulo:"Já vendo, quero crescer",          descricao:"Negócio rodando, foco em escalar",              formato:"exercicio", tempo_min:15 },
  ],
  "ex-01": [
    { id:"e1a", no_id:"ex-01", titulo:"O mapa da motivação",         descricao:"3 razões para empreender que sobrevivem a um ano difícil", formato:"exercicio", tempo_min:30 },
    { id:"e1b", no_id:"ex-01", titulo:"Diferença entre ideia e propósito",  descricao:"O que você quer fazer vs por que você quer fazer",     formato:"texto",     tempo_min:15 },
    { id:"e1c", no_id:"ex-01", titulo:"Conversa honesta consigo mesmo",     descricao:"Reflexão guiada sobre o que você está disposto a abrir mão", formato:"audio", tempo_min:20 },
  ],
  "ex-02": [
    { id:"e2a", no_id:"ex-02", titulo:"Diário de problemas",              descricao:"7 dias registrando o que te incomoda — padrões aparecem",  formato:"exercicio", tempo_min:45 },
    { id:"e2b", no_id:"ex-02", titulo:"Como enxergar onde outros não enxergam", descricao:"Técnica de observação usada por fundadores de sucesso", formato:"texto",   tempo_min:20 },
  ],
  "ex-03": [
    { id:"e3a", no_id:"ex-03", titulo:"De onde vêm as boas ideias",       descricao:"A maioria das grandes empresas nasceu de uma frustração",   formato:"texto",     tempo_min:20 },
    { id:"e3b", no_id:"ex-03", titulo:"Brainstorm estruturado",           descricao:"Template para gerar e filtrar 20 ideias em uma sessão",     formato:"ferramenta",tempo_min:30 },
  ],
  "id-01": [
    { id:"i1a", no_id:"id-01", titulo:"O teste dos 5 porquês",           descricao:"Chegar na raiz do problema antes de propor qualquer solução",formato:"exercicio", tempo_min:20 },
    { id:"i1b", no_id:"id-01", titulo:"Como fazer entrevistas de problema",descricao:"Script e postura para descobrir se o problema é real",     formato:"guia",      tempo_min:30 },
    { id:"i1c", no_id:"id-01", titulo:"Validação sem sair de casa",       descricao:"Reddit, grupos e pesquisas gratuitas para confirmar demanda",formato:"ferramenta",tempo_min:40 },
    { id:"i1d", no_id:"id-01", titulo:"Sinais de mercado",               descricao:"Como pesquisar se as pessoas já tentam resolver de outra forma",formato:"texto",  tempo_min:25 },
  ],
  "id-02": [
    { id:"i2a", no_id:"id-02", titulo:"TAM, SAM, SOM simplificados",      descricao:"Estimar o tamanho do mercado sem ser cientista de dados",   formato:"texto",     tempo_min:20 },
    { id:"i2b", no_id:"id-02", titulo:"Mapeando concorrentes",            descricao:"Quem já existe, como cobram, onde falham",                   formato:"exercicio", tempo_min:45 },
    { id:"i2c", no_id:"id-02", titulo:"Persona real vs imaginada",        descricao:"Perfil de cliente baseado em pessoas reais, não suposições", formato:"guia",      tempo_min:30 },
  ],
  "id-03": [
    { id:"i3a", no_id:"id-03", titulo:"Script de entrevista de cliente",  descricao:"As 10 perguntas que revelam mais que qualquer pesquisa",     formato:"ferramenta",tempo_min:20 },
    { id:"i3b", no_id:"id-03", titulo:"Como abordar desconhecidos",       descricao:"Mensagens que funcionam para conseguir 20 minutos",          formato:"guia",      tempo_min:15 },
    { id:"i3c", no_id:"id-03", titulo:"O que ouvir vs o que as pessoas dizem", descricao:"A habilidade mais subestimada em validação",          formato:"texto",     tempo_min:25 },
  ],
  "id-04": [
    { id:"i4a", no_id:"id-04", titulo:"O que é MVP de verdade",          descricao:"MVP não é produto ruim — é o menor teste que gera aprendizado",formato:"texto",   tempo_min:20 },
    { id:"i4b", no_id:"id-04", titulo:"Tipos de MVP",                    descricao:"Landing page, Wizard of Oz, concierge, protótipo",            formato:"guia",     tempo_min:30 },
    { id:"i4c", no_id:"id-04", titulo:"Construindo em 1 semana",         descricao:"De ideia a MVP testável em 7 dias com zero investimento",     formato:"exercicio",tempo_min:60 },
    { id:"i4d", no_id:"id-04", titulo:"Ferramentas no-code para MVPs",   descricao:"Carrd, Typeform, Notion, WhatsApp — combinações que funcionam",formato:"ferramenta",tempo_min:45 },
  ],
  "vd-01": [
    { id:"v1a", no_id:"vd-01", titulo:"North Star metric",               descricao:"O único número que, se crescer, significa que tudo vai bem",  formato:"texto",     tempo_min:25 },
    { id:"v1b", no_id:"vd-01", titulo:"Métricas de engajamento básicas", descricao:"O que medir quando você tem 10 usuários, não 10.000",         formato:"texto",     tempo_min:20 },
    { id:"v1c", no_id:"vd-01", titulo:"Dashboard de tração",             descricao:"Template de planilha para acompanhar seu crescimento",        formato:"ferramenta",tempo_min:35 },
  ],
  "vd-02": [
    { id:"v2a", no_id:"vd-02", titulo:"Os 3 canais que funcionam no início",descricao:"Boca a boca, conteúdo e vendas diretas — por que os outros são distração",formato:"texto",tempo_min:25 },
    { id:"v2b", no_id:"vd-02", titulo:"Mapeando onde seu cliente está",  descricao:"Online e offline — quais comunidades, eventos, plataformas",  formato:"exercicio", tempo_min:30 },
    { id:"v2c", no_id:"vd-02", titulo:"Primeiro experimento de aquisição",descricao:"Testar um canal em 2 semanas com R$0",                       formato:"ferramenta",tempo_min:60 },
  ],
  "vd-03": [
    { id:"v3a", no_id:"vd-03", titulo:"Retenção é crescimento",          descricao:"Manter clientes custa 5x menos que adquirir novos",           formato:"texto",     tempo_min:20 },
    { id:"v3b", no_id:"vd-03", titulo:"Churn — por que clientes saem",   descricao:"As causas reais e como combater cada uma",                    formato:"guia",      tempo_min:30 },
  ],
  "vd-04": [
    { id:"v4a", no_id:"vd-04", titulo:"Primeiro contratado vs primeiro sócio",descricao:"Quando trazer alguém e em qual formato",                 formato:"texto",     tempo_min:25 },
    { id:"v4b", no_id:"vd-04", titulo:"Como delegar sem perder qualidade",descricao:"O erro do fundador que não consegue largar o controle",      formato:"audio",     tempo_min:20 },
    { id:"v4c", no_id:"vd-04", titulo:"Cultura no início",               descricao:"Os primeiros 3 funcionários definem a empresa para sempre",   formato:"texto",     tempo_min:15 },
  ],
  "dest-01": [
    { id:"dt1a",no_id:"dest-01",titulo:"Os 4 modelos de negócio mais comuns",descricao:"Assinatura, marketplace, SaaS, serviço",                formato:"texto",     tempo_min:25 },
    { id:"dt1b",no_id:"dest-01",titulo:"Canvas simplificado",            descricao:"Versão de 1 página do Business Model Canvas",                formato:"ferramenta",tempo_min:60 },
    { id:"dt1c",no_id:"dest-01",titulo:"Unit economics para iniciantes", descricao:"CAC e LTV — os dois números que mais importam",              formato:"guia",      tempo_min:30 },
  ],
  "dest-02": [
    { id:"dt2a",no_id:"dest-02",titulo:"O que é uma empresa que funciona sem você",descricao:"O objetivo final — opera quando você está de férias",formato:"texto",   tempo_min:30 },
    { id:"dt2b",no_id:"dest-02",titulo:"Carta para o fundador do futuro",descricao:"Reflexão sobre o que você aprendeu e fará diferente",        formato:"exercicio", tempo_min:45 },
  ],
}

// ─── CAMADA DE DADOS (swap por Supabase aqui) ────────────────
// Para migrar: substitua estas funções por chamadas ao Supabase.
// A assinatura (inputs/outputs) permanece idêntica.

async function fetchNos()      { return MOCK_NOS }
async function fetchConexoes() { return MOCK_CONEXOES }
async function fetchConteudos(noId) { return MOCK_CONTEUDOS[noId] || [] }

async function salvarProgresso(usuarioId, noId, conteudoId, formato) {
  // TODO: supabase.from('progresso').insert(...)
  const key = `progresso_${usuarioId}`
  const atual = JSON.parse(localStorage.getItem(key) || "[]")
  const novo = { no_id: noId, conteudo_id: conteudoId, formato_escolhido: formato, concluido: false, criado_em: new Date().toISOString() }
  localStorage.setItem(key, JSON.stringify([...atual, novo]))
  return novo
}

async function marcarConcluido(usuarioId, noId) {
  const key = `progresso_${usuarioId}`
  const atual = JSON.parse(localStorage.getItem(key) || "[]")
  const atualizado = atual.map(h => h.no_id === noId ? { ...h, concluido: true, concluido_em: new Date().toISOString() } : h)
  localStorage.setItem(key, JSON.stringify(atualizado))
}

async function carregarProgresso(usuarioId) {
  const key = `progresso_${usuarioId}`
  return JSON.parse(localStorage.getItem(key) || "[]")
}

async function salvarUsuario(usuario) {
  localStorage.setItem("usuario_trilha", JSON.stringify(usuario))
}

async function carregarUsuario() {
  const raw = localStorage.getItem("usuario_trilha")
  return raw ? JSON.parse(raw) : null
}

// ─── CONSTANTES DE UI ────────────────────────────────────────
const FASE_COR = { inicio:"#F0A500", descoberta:"#39C5CF", tracao:"#3FB950", crescimento:"#A371F7" }
const FORMATO_META = {
  exercicio:  { emoji:"✏️", cor:"#F0A500", bg:"rgba(240,165,0,.12)" },
  texto:      { emoji:"📄", cor:"#39C5CF", bg:"rgba(57,197,207,.12)" },
  audio:      { emoji:"🎧", cor:"#A371F7", bg:"rgba(163,113,247,.12)" },
  video:      { emoji:"▶️", cor:"#E05C5C", bg:"rgba(224,92,92,.12)" },
  guia:       { emoji:"🗺️", cor:"#3FB950", bg:"rgba(63,185,80,.12)" },
  ferramenta: { emoji:"🔧", cor:"#FFD166", bg:"rgba(255,209,102,.12)" },
}

const inputStyle = {
  width:"100%", background:C.surface, border:`1px solid ${C.border}`,
  borderRadius:10, padding:"13px 16px", fontSize:15, color:C.text,
  fontFamily:FONT.body, outline:"none",
}

// ─── COMPONENTES ─────────────────────────────────────────────

function FormatoBadge({ formato }) {
  const m = FORMATO_META[formato] || { emoji:"•", cor:C.muted, bg:C.faint }
  return (
    <span style={{ display:"inline-flex", alignItems:"center", gap:5, padding:"3px 10px",
      borderRadius:20, fontSize:11, fontWeight:500, background:m.bg, color:m.cor }}>
      <span style={{fontSize:12}}>{m.emoji}</span>{formato}
    </span>
  )
}

function FasePill({ fase }) {
  const cor = FASE_COR[fase] || C.muted
  return (
    <span style={{ fontSize:10, fontWeight:600, letterSpacing:".5px", textTransform:"uppercase",
      color:cor, padding:"2px 8px", borderRadius:20, background:cor+"18", border:`1px solid ${cor}28` }}>
      {fase}
    </span>
  )
}

// ─── TELA: ONBOARDING ────────────────────────────────────────
function Onboarding({ onSubmit }) {
  const [nome, setNome]       = useState("")
  const [contexto, setContexto] = useState("")
  const [tempo, setTempo]     = useState("30")
  const [step, setStep]       = useState(0)

  const steps = [
    {
      label: "Como você se chama?",
      hint:  "Só o primeiro nome está ótimo.",
      content: (
        <input value={nome} onChange={e=>setNome(e.target.value)}
          onKeyDown={e=>e.key==="Enter"&&nome.trim()&&setStep(1)}
          placeholder="Seu nome..." style={inputStyle} autoFocus />
      ),
      ok: nome.trim().length > 0,
      next: ()=>setStep(1),
    },
    {
      label: `Olá, ${nome}. Em uma frase: qual problema você quer resolver?`,
      hint:  "Não precisa ser perfeito — é para contextualizar sua trilha.",
      content: (
        <textarea value={contexto} onChange={e=>setContexto(e.target.value)}
          placeholder="Ex: Quero ajudar pequenos comerciantes a vender online..."
          rows={3} style={{ ...inputStyle, resize:"none", lineHeight:1.6 }} autoFocus />
      ),
      ok: contexto.trim().length > 10,
      next: ()=>setStep(2),
    },
    {
      label: "Quanto tempo por sessão você tem?",
      hint:  "A trilha adapta os formatos ao seu tempo.",
      content: (
        <div style={{ display:"flex", gap:10, flexWrap:"wrap" }}>
          {["15","30","60","90+"].map(t=>(
            <button key={t} onClick={()=>setTempo(t)}
              style={{ padding:"10px 22px", borderRadius:8, fontSize:14, cursor:"pointer",
                background:tempo===t?C.amber:"transparent",
                color:tempo===t?"#000":C.text,
                border:`1px solid ${tempo===t?C.amber:C.border}`,
                fontFamily:FONT.body, transition:"all .18s" }}>
              {t} min
            </button>
          ))}
        </div>
      ),
      ok: true,
      next: ()=>onSubmit({
        id: crypto.randomUUID(),
        nome, contexto_negocio: contexto,
        tempo_disponivel: parseInt(tempo)||30,
        perfil_momento: "explorando",
        formatos_preferidos: [],
        no_atual: "diag-01",
      }),
    },
  ]

  const s = steps[step]

  return (
    <div style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", padding:24 }}>
      <div className="fade-up" style={{ maxWidth:500, width:"100%" }}>
        {/* Logo */}
        <div style={{ marginBottom:52, display:"flex", alignItems:"center", gap:10 }}>
          <div style={{ width:30,height:30,borderRadius:8,background:C.amber,
            display:"flex",alignItems:"center",justifyContent:"center",fontSize:16 }}>◈</div>
          <span style={{ fontFamily:FONT.display,fontSize:18,fontWeight:400,color:C.text }}>trilha</span>
        </div>

        {/* Progresso */}
        <div style={{ display:"flex", gap:6, marginBottom:40 }}>
          {steps.map((_,i)=>(
            <div key={i} style={{ height:3,flex:1,borderRadius:2,
              background:i<=step?C.amber:C.border,transition:"background .3s" }}/>
          ))}
        </div>

        <p style={{ fontFamily:FONT.display,fontSize:26,fontWeight:300,lineHeight:1.4,marginBottom:8 }}>
          {s.label}
        </p>
        <p style={{ fontSize:13,color:C.muted,marginBottom:28 }}>{s.hint}</p>
        {s.content}

        <button onClick={s.next} disabled={!s.ok}
          style={{ marginTop:24,width:"100%",padding:14,borderRadius:10,fontSize:15,
            fontWeight:500,cursor:s.ok?"pointer":"not-allowed",border:"none",
            background:s.ok?C.amber:C.border,color:s.ok?"#000":C.muted,
            fontFamily:FONT.body,transition:"all .2s" }}>
          {step<steps.length-1?"Continuar →":"Começar minha trilha →"}
        </button>

        {step>0&&(
          <button onClick={()=>setStep(s=>s-1)}
            style={{ marginTop:12,width:"100%",padding:10,borderRadius:8,
              fontSize:13,color:C.muted,background:"transparent",border:"none",
              cursor:"pointer",fontFamily:FONT.body }}>
            ← Voltar
          </button>
        )}
      </div>
    </div>
  )
}

// ─── TELA: MENU DE ESCOLHA DO NÓ ────────────────────────────
function MenuNo({ no, conteudos, perfil_momento, onEscolher, onVoltar }) {
  const [escolhido, setEscolhido] = useState(null)

  const isDiagnostico = no.tipo === "diagnostico"

  return (
    <div style={{ minHeight:"100vh", padding:"32px 24px" }}>
      <div style={{ maxWidth:640, margin:"0 auto" }}>
        <button onClick={onVoltar}
          style={{ color:C.muted,fontSize:13,background:"none",border:"none",
            marginBottom:32,cursor:"pointer",fontFamily:FONT.body,
            display:"flex",alignItems:"center",gap:6 }}>
          ← voltar
        </button>

        <div className="fade-up" style={{ marginBottom:32 }}>
          <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:10 }}>
            <FasePill fase={no.fase}/>
            <span style={{ fontSize:11,color:C.muted,fontWeight:500,textTransform:"uppercase",letterSpacing:".5px" }}>
              {no.tipo}
            </span>
          </div>
          <h2 style={{ fontFamily:FONT.display,fontSize:28,fontWeight:300,color:C.text,marginBottom:8 }}>
            {no.titulo}
          </h2>
          <p style={{ color:C.muted,fontSize:14,lineHeight:1.6 }}>{no.descricao}</p>

          {!isDiagnostico && (
            <div style={{ marginTop:16,padding:"12px 16px",background:C.surface,
              borderRadius:10,border:`1px solid ${C.border}`,fontSize:13,color:C.muted }}>
              Escolha <strong style={{color:C.text}}>um caminho</strong> abaixo.
              Todos levam ao mesmo aprendizado — por rotas diferentes.
            </div>
          )}
        </div>

        <div style={{ display:"flex",flexDirection:"column",gap:12,marginBottom:28 }}>
          {conteudos.map((c,i)=>{
            const sel = escolhido?.id===c.id
            return (
              <div key={c.id} onClick={()=>setEscolhido(c)}
                style={{ background:sel?C.amberDim:C.surface,
                  border:`1px solid ${sel?C.amber:C.border}`,
                  borderRadius:12,padding:"18px 20px",cursor:"pointer",
                  transition:"all .18s",
                  animation:`fadeUp .3s ${i*.07}s ease both` }}>
                <div style={{ display:"flex",justifyContent:"space-between",
                  alignItems:"flex-start",marginBottom:10 }}>
                  <FormatoBadge formato={c.formato}/>
                  <span style={{ fontSize:12,color:C.muted }}>⏱ {c.tempo_min} min</span>
                </div>
                <p style={{ fontSize:15,fontWeight:500,color:C.text,marginBottom:6 }}>{c.titulo}</p>
                <p style={{ fontSize:13,color:C.muted,lineHeight:1.6 }}>{c.descricao}</p>
                {sel&&(
                  <div style={{ marginTop:10,display:"flex",alignItems:"center",gap:6 }}>
                    <div style={{ width:6,height:6,borderRadius:"50%",background:C.amber }}/>
                    <span style={{ fontSize:12,color:C.amber }}>selecionado</span>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        <button onClick={()=>escolhido&&onEscolher(escolhido)} disabled={!escolhido}
          style={{ width:"100%",padding:14,borderRadius:10,fontSize:15,fontWeight:500,
            cursor:escolhido?"pointer":"not-allowed",border:"none",fontFamily:FONT.body,
            background:escolhido?C.amber:C.border,
            color:escolhido?"#000":C.muted,transition:"all .2s" }}>
          {escolhido?`Trilhar: "${escolhido.titulo}" →`:"Selecione um caminho acima"}
        </button>
      </div>
    </div>
  )
}

// ─── TELA: PRÓXIMAS OPÇÕES (mapa de decisão) ─────────────────
function MapaDecisao({ usuario, opcoes, historico, onEscolherNo }) {
  const totalConcluidos = historico.filter(h=>h.concluido).length

  return (
    <div style={{ minHeight:"100vh",padding:"32px 24px" }}>
      <div style={{ maxWidth:720,margin:"0 auto" }}>
        <div className="fade-up" style={{ marginBottom:36 }}>
          <div style={{ display:"flex",alignItems:"center",gap:10,marginBottom:16 }}>
            <div style={{ width:28,height:28,borderRadius:7,background:C.amber,
              display:"flex",alignItems:"center",justifyContent:"center",fontSize:14 }}>◈</div>
            <span style={{ fontFamily:FONT.display,fontSize:16,color:C.text }}>trilha</span>
          </div>
          <h1 style={{ fontFamily:FONT.display,fontSize:28,fontWeight:300,color:C.text,marginBottom:6 }}>
            Para onde agora, {usuario.nome}?
          </h1>
          <p style={{ color:C.muted,fontSize:14 }}>
            {totalConcluidos} nó{totalConcluidos!==1?"s":""} concluído{totalConcluidos!==1?"s":""} ·{" "}
            {opcoes.length} caminho{opcoes.length!==1?"s":""} disponível{opcoes.length!==1?"s":""}
          </p>
        </div>

        {/* Trilha visual — linha com nós visitados */}
        {historico.length > 0 && (
          <div style={{ marginBottom:32,padding:"16px 20px",background:C.surface,
            borderRadius:12,border:`1px solid ${C.border}` }}>
            <p style={{ fontSize:11,fontWeight:600,letterSpacing:".5px",
              color:C.muted,textTransform:"uppercase",marginBottom:12 }}>
              seu caminho até aqui
            </p>
            <div style={{ display:"flex",alignItems:"center",gap:8,flexWrap:"wrap" }}>
              {historico.filter(h=>h.concluido).map((h,i)=>{
                const no = MOCK_NOS.find(n=>n.id===h.no_id)
                return no ? (
                  <div key={h.no_id} style={{ display:"flex",alignItems:"center",gap:8 }}>
                    {i>0&&<span style={{ color:C.border,fontSize:18 }}>›</span>}
                    <span style={{ fontSize:12,color:C.green,
                      padding:"3px 10px",borderRadius:20,
                      background:"rgba(63,185,80,.1)",
                      border:"1px solid rgba(63,185,80,.2)" }}>
                      ✓ {no.titulo}
                    </span>
                  </div>
                ) : null
              })}
              <span style={{ color:C.border,fontSize:18 }}>›</span>
              <span style={{ fontSize:12,color:C.amber,
                padding:"3px 10px",borderRadius:20,
                background:C.amberDim,border:`1px solid ${C.amber}40` }}>
                agora
              </span>
            </div>
          </div>
        )}

        {/* Opções sugeridas pelo motor */}
        <p style={{ fontSize:11,fontWeight:600,letterSpacing:".5px",
          color:C.muted,textTransform:"uppercase",marginBottom:14 }}>
          caminhos sugeridos para você
        </p>

        <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(280px,1fr))",gap:12 }}>
          {opcoes.map((no,i)=>(
            <div key={no.id} onClick={()=>onEscolherNo(no)}
              style={{ background:C.surface,border:`1px solid ${C.border}`,
                borderRadius:12,padding:"18px 20px",cursor:"pointer",
                transition:"all .18s",
                animation:`fadeUp .35s ${i*.08}s ease both` }}
              onMouseEnter={e=>{e.currentTarget.style.borderColor=C.borderHover;e.currentTarget.style.background=C.card}}
              onMouseLeave={e=>{e.currentTarget.style.borderColor=C.border;e.currentTarget.style.background=C.surface}}>
              <div style={{ display:"flex",justifyContent:"space-between",
                alignItems:"flex-start",marginBottom:10 }}>
                <FasePill fase={no.fase}/>
                {no.tipo==="destino"&&(
                  <span style={{ fontSize:10,color:C.purple,
                    padding:"2px 8px",borderRadius:20,
                    background:"rgba(163,113,247,.1)" }}>destino</span>
                )}
              </div>
              <p style={{ fontSize:15,fontWeight:500,color:C.text,marginBottom:6 }}>
                {no.titulo}
              </p>
              <p style={{ fontSize:13,color:C.muted,lineHeight:1.5 }}>
                {no.descricao}
              </p>
              <div style={{ marginTop:14,paddingTop:14,
                borderTop:`1px solid ${C.border}`,
                fontSize:12,color:C.amber }}>
                → Escolher como trilhar
              </div>
            </div>
          ))}
        </div>

        {opcoes.length===0&&(
          <div style={{ padding:"48px 24px",textAlign:"center" }}>
            <div style={{ fontSize:40,marginBottom:16 }}>🎯</div>
            <p style={{ fontFamily:FONT.display,fontSize:24,fontWeight:300,color:C.text,marginBottom:8 }}>
              Trilha completa!
            </p>
            <p style={{ color:C.muted,fontSize:14 }}>
              Você percorreu todos os caminhos disponíveis para o seu perfil.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

// ─── TELA: CONCLUSÃO ─────────────────────────────────────────
function Conclusao({ no, conteudo, onConcluir }) {
  const [done, setDone] = useState(false)

  function confirmar() {
    setDone(true)
    setTimeout(onConcluir, 900)
  }

  return (
    <div style={{ minHeight:"100vh",display:"flex",alignItems:"center",
      justifyContent:"center",padding:24 }}>
      <div className="fade-up" style={{ maxWidth:500,width:"100%",textAlign:"center" }}>
        <div style={{ fontSize:44,marginBottom:20 }}>{done?"✅":"◈"}</div>
        <h2 style={{ fontFamily:FONT.display,fontSize:26,fontWeight:300,
          color:C.text,marginBottom:10 }}>
          {done?"Nó concluído!":"Caminho escolhido"}
        </h2>
        <p style={{ color:C.muted,fontSize:14,marginBottom:32,lineHeight:1.7 }}>
          Você vai trilhar <strong style={{color:C.text}}>"{no.titulo}"</strong> através de{" "}
          <strong style={{color:C.amber}}>"{conteudo.titulo}"</strong>.
        </p>

        <div style={{ background:C.surface,border:`1px solid ${C.border}`,
          borderRadius:14,padding:"20px 24px",marginBottom:32,textAlign:"left" }}>
          <div style={{ display:"flex",justifyContent:"space-between",
            alignItems:"center",marginBottom:12 }}>
            <FormatoBadge formato={conteudo.formato}/>
            <span style={{ fontSize:12,color:C.muted }}>⏱ {conteudo.tempo_min} min</span>
          </div>
          <p style={{ fontSize:15,fontWeight:500,color:C.text,marginBottom:6 }}>{conteudo.titulo}</p>
          <p style={{ fontSize:13,color:C.muted,lineHeight:1.6 }}>{conteudo.descricao}</p>
        </div>

        {!done?(
          <>
            <p style={{ fontSize:13,color:C.muted,marginBottom:20 }}>
              Depois de concluir o conteúdo, marque abaixo para avançar.
            </p>
            <button onClick={confirmar}
              style={{ width:"100%",padding:14,borderRadius:10,fontSize:15,
                fontWeight:500,cursor:"pointer",border:"none",fontFamily:FONT.body,
                background:C.green,color:"#000" }}>
              Marcar como concluído ✓
            </button>
          </>
        ):(
          <p style={{ color:C.muted,fontSize:14,animation:"fadeIn .5s ease" }}>
            Calculando próximos caminhos...
          </p>
        )}
      </div>
    </div>
  )
}

// ─── APP PRINCIPAL ────────────────────────────────────────────
export default function App() {
  const [tela,       setTela]       = useState("loading")
  const [usuario,    setUsuario]    = useState(null)
  const [historico,  setHistorico]  = useState([])
  const [nos,        setNos]        = useState([])
  const [conexoes,   setConexoes]   = useState([])
  const [opcoes,     setOpcoes]     = useState([])
  const [noAtivo,    setNoAtivo]    = useState(null)
  const [conteudosAtivos, setConteudosAtivos] = useState([])
  const [conteudoEscolhido, setConteudoEscolhido] = useState(null)

  // Inicializa — carrega dados e usuário salvo
  useEffect(()=>{
    async function init() {
      const [nosData, conexoesData, userSalvo] = await Promise.all([
        fetchNos(), fetchConexoes(), carregarUsuario()
      ])
      setNos(nosData)
      setConexoes(conexoesData)

      if (userSalvo) {
        const hist = await carregarProgresso(userSalvo.id)
        setUsuario(userSalvo)
        setHistorico(hist)
        await calcularProximasOpcoes(userSalvo, hist, nosData, conexoesData)
        setTela("mapa")
      } else {
        setTela("onboarding")
      }
    }
    init()
  }, [])

  // Calcula próximas opções com o motor
  const calcularProximasOpcoes = useCallback(async (user, hist, nosData, conexoesData) => {
    const todosConteudos = Object.values(MOCK_CONTEUDOS).flat()
    const { opcoes: prox, destino } = proximasOpcoes({
      nos: nosData,
      conexoes: conexoesData,
      conteudos: todosConteudos,
      usuario: user,
      historico: hist,
    })
    setOpcoes(prox)
    if (destino) setTela("destino")
  }, [])

  async function handleOnboarding(novoUsuario) {
    await salvarUsuario(novoUsuario)
    setUsuario(novoUsuario)
    await calcularProximasOpcoes(novoUsuario, [], nos, conexoes)
    setTela("mapa")
  }

  async function handleEscolherNo(no) {
    const conteudosDoNo = await fetchConteudos(no.id)
    const histFiltrado  = historico.filter(h=>h.concluido)

    // Filtra e ordena conteúdos pelo perfil do usuário
    const sugeridos = conteudosSugeridos(conteudosDoNo, usuario, histFiltrado)
    setNoAtivo(no)
    setConteudosAtivos(sugeridos.length>0?sugeridos:conteudosDoNo)
    setTela("menu")
  }

  async function handleEscolherConteudo(conteudo) {
    // Salva a escolha e vai para confirmação
    await salvarProgresso(usuario.id, noAtivo.id, conteudo.id, conteudo.formato)
    const novoHist = await carregarProgresso(usuario.id)
    setHistorico(novoHist)
    setConteudoEscolhido(conteudo)
    setTela("conclusao")
  }

  async function handleConcluir() {
    // Marca como concluído e atualiza perfil de preferências
    await marcarConcluido(usuario.id, noAtivo.id)
    const novoHist = await carregarProgresso(usuario.id)
    setHistorico(novoHist)

    // Atualiza formatos preferidos com base no histórico acumulado
    const novasPrefs = atualizarPreferencias(novoHist)
    const novoUsuario = {
      ...usuario,
      no_atual: noAtivo.id,
      formatos_preferidos: novasPrefs,
    }
    await salvarUsuario(novoUsuario)
    setUsuario(novoUsuario)

    // Recalcula próximos caminhos com o motor
    await calcularProximasOpcoes(novoUsuario, novoHist, nos, conexoes)
    setTela("mapa")
  }

  // Loading
  if (tela==="loading") {
    return (
      <div style={{ minHeight:"100vh",display:"flex",alignItems:"center",
        justifyContent:"center",color:C.muted,fontFamily:FONT.body,fontSize:14 }}>
        <div>carregando trilha...</div>
      </div>
    )
  }

  return (
    <>
      <style>{GLOBAL_CSS}</style>

      {tela==="onboarding" && <Onboarding onSubmit={handleOnboarding}/>}

      {tela==="mapa" && usuario && (
        <MapaDecisao
          usuario={usuario}
          opcoes={opcoes}
          historico={historico}
          onEscolherNo={handleEscolherNo}
        />
      )}

      {tela==="menu" && noAtivo && (
        <MenuNo
          no={noAtivo}
          conteudos={conteudosAtivos}
          perfil_momento={usuario?.perfil_momento}
          onEscolher={handleEscolherConteudo}
          onVoltar={()=>setTela("mapa")}
        />
      )}

      {tela==="conclusao" && noAtivo && conteudoEscolhido && (
        <Conclusao
          no={noAtivo}
          conteudo={conteudoEscolhido}
          onConcluir={handleConcluir}
        />
      )}
    </>
  )
}