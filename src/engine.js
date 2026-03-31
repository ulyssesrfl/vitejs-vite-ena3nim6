// ============================================================
// MOTOR DE NAVEGAÇÃO — trilha.app
// Lógica pura: sem React, sem Supabase, sem UI.
// Pode ser testado no console do browser ou com Node.js.
// ============================================================

// ─── CAMADA 1: FILTRO DE ELEGIBILIDADE ──────────────────────
// Pergunta: quais nós esta pessoa PODE ver agora?
// Determinístico — resultado sempre igual para o mesmo input.

export function nosElegiveis(nos, conexoes, usuario, idsVisitados) {
  // Quais nós têm conexão chegando a partir do nó atual?
  const destinos = conexoes
    .filter(c => c.no_origem === usuario.no_atual)
    .map(c => c.no_destino)

  // Inclui também nós marcados como obrigatórios não visitados
  const obrigatorios = nos
    .filter(n => n.obrigatorio && !idsVisitados.includes(n.id))
    .map(n => n.id)

  const candidatos = [...new Set([...destinos, ...obrigatorios])]

  return nos.filter(no => {
    // 1. Está na lista de candidatos?
    if (!candidatos.includes(no.id)) return false

    // 2. Já foi visitado?
    if (idsVisitados.includes(no.id)) return false

    // 3. Perfil de momento bate com as condições do nó?
    const cond = no.condicoes_entrada || {}
    if (cond.perfil && !cond.perfil.includes(usuario.perfil_momento)) return false

    // 4. Pré-requisitos todos concluídos?
    if (cond.requer) {
      const ok = cond.requer.every(r => idsVisitados.includes(r))
      if (!ok) return false
    }

    return true
  })
}

// ─── CAMADA 2: SCORE DE RELEVÂNCIA ──────────────────────────
// Pergunta: entre os elegíveis, quais são mais relevantes AGORA?
// Soma ponderada de sinais — cada sinal tem um peso (0–100 no total).

const PESOS = {
  afinidade_fase:    35, // fase do nó bate com momento atual
  formato_preferido: 25, // tem conteúdo no formato que a pessoa prefere
  tempo_disponivel:  20, // cabe no tempo declarado da sessão
  sequencia_natural: 15, // é o próximo passo lógico no grafo
  diversidade:        5, // penaliza repetição de formato
}

export function calcularScore(no, conteudosDoNo, usuario, historico) {
  let score = 0

  // Sinal 1 — Afinidade de fase
  const faseAtual = faseDoMomento(usuario.perfil_momento)
  if (no.fase === faseAtual) score += PESOS.afinidade_fase

  // Sinal 2 — Formato preferido (inferido do histórico)
  const formatoPref = formatoMaisEscolhido(historico)
  const temFormatoPref = conteudosDoNo.some(c => c.formato === formatoPref)
  if (temFormatoPref) score += PESOS.formato_preferido

  // Sinal 3 — Tempo disponível (tem algum conteúdo que cabe na sessão?)
  const cabeTempo = conteudosDoNo.some(c => c.tempo_min <= usuario.tempo_disponivel)
  if (cabeTempo) score += PESOS.tempo_disponivel

  // Sinal 4 — Sequência natural (nó imediatamente conectado ao atual)
  // (já foi filtrado pelo eligível, mas nós diretos ganham bônus)
  if (no._distancia === 1) score += PESOS.sequencia_natural

  // Sinal 5 — Diversidade: penaliza se mesmo formato nas últimas 3 escolhas
  if (formatoPref && formatoRepetido(historico, formatoPref, 3)) {
    score -= 10
  }

  return Math.max(0, score) // score nunca negativo
}

// ─── CAMADA 3: SELEÇÃO FINAL (ε-greedy) ─────────────────────
// Pergunta: quais 4 opções mostrar, sem revelar o ranking?
// 80% top scores (exploração do que funciona)
// 20% surpresa — um nó de outro ramo (evita bolha de filtro)

export function selecionarOpcoes(nosComScore, n = 4, epsilon = 0.2) {
  if (nosComScore.length === 0) return []
  if (nosComScore.length <= n) return embaralhar(nosComScore.map(x => x.no))

  // Ordena por score decrescente
  const rankeados = [...nosComScore].sort((a, b) => b.score - a.score)

  const nSurpresa   = Math.max(1, Math.round(n * epsilon)) // 1 de 4
  const nConfianca  = n - nSurpresa                        // 3 de 4

  const top      = rankeados.slice(0, nConfianca).map(x => x.no)
  const resto    = rankeados.slice(nConfianca)
  const surpresa = resto.length > 0
    ? [escolherAleatorio(resto).no]
    : []

  // Embaralha para não revelar que um é "surpresa"
  return embaralhar([...top, ...surpresa])
}

// ─── FUNÇÃO PRINCIPAL — une as 3 camadas ────────────────────
// Esta é a única função que o app precisa chamar.

export function proximasOpcoes({
  nos,
  conexoes,
  conteudos,
  usuario,
  historico,          // array de { no_id, formato_escolhido, concluido }
  nOpcoes = 4,
}) {
  const idsVisitados = historico
    .filter(h => h.concluido)
    .map(h => h.no_id)

  // Camada 1: filtra
  const elegiveis = nosElegiveis(nos, conexoes, usuario, idsVisitados)

  if (elegiveis.length === 0) return { opcoes: [], destino: true }

  // Anota distância (1 = conexão direta, 2+ = nó obrigatório salvo)
  const destinosDiretos = conexoes
    .filter(c => c.no_origem === usuario.no_atual)
    .map(c => c.no_destino)

  const elegiveisMarcados = elegiveis.map(no => ({
    ...no,
    _distancia: destinosDiretos.includes(no.id) ? 1 : 2,
  }))

  // Camada 2: calcula score de cada nó
  const nosComScore = elegiveisMarcados.map(no => {
    const conteudosDoNo = conteudos.filter(c => c.no_id === no.id)
    return {
      no,
      score: calcularScore(no, conteudosDoNo, usuario, historico),
    }
  })

  // Camada 3: seleciona as opções finais
  const opcoes = selecionarOpcoes(nosComScore, nOpcoes)

  return { opcoes, destino: false }
}

// ─── FILTRO DE CONTEÚDOS POR PERFIL ─────────────────────────
// Dado um nó e o perfil do usuário, retorna os conteúdos
// ordenados por preferência de formato e tempo.

export function conteudosSugeridos(conteudosDoNo, usuario, historico, max = 4) {
  const formatoPref = formatoMaisEscolhido(historico)

  return [...conteudosDoNo]
    .filter(c => c.tempo_min <= usuario.tempo_disponivel + 15) // margem de 15min
    .sort((a, b) => {
      // Formato preferido primeiro
      const aMatch = a.formato === formatoPref ? 1 : 0
      const bMatch = b.formato === formatoPref ? 1 : 0
      if (bMatch !== aMatch) return bMatch - aMatch
      // Depois por tempo (menor primeiro se pouco tempo disponível)
      if (usuario.tempo_disponivel <= 30) return a.tempo_min - b.tempo_min
      return 0
    })
    .slice(0, max)
}

// ─── FUNÇÕES DE APRENDIZAGEM DO PERFIL ──────────────────────
// Atualiza as preferências de formato com base no histórico.
// Retorna um novo array — nunca muta o original.

export function atualizarPreferencias(historico) {
  const contagem = {}
  historico.forEach(h => {
    if (h.formato_escolhido) {
      contagem[h.formato_escolhido] = (contagem[h.formato_escolhido] || 0) + 1
    }
  })

  // Retorna array ordenado por frequência
  return Object.entries(contagem)
    .sort((a, b) => b[1] - a[1])
    .map(([formato]) => formato)
}

// ─── HELPERS ────────────────────────────────────────────────

function faseDoMomento(perfil_momento) {
  const mapa = {
    explorando: 'inicio',
    ideia:      'inicio',
    validando:  'descoberta',
    vendendo:   'tracao',
    escalando:  'crescimento',
  }
  return mapa[perfil_momento] || 'inicio'
}

function formatoMaisEscolhido(historico) {
  if (!historico || historico.length === 0) return null
  const contagem = {}
  historico.forEach(h => {
    if (h.formato_escolhido)
      contagem[h.formato_escolhido] = (contagem[h.formato_escolhido] || 0) + 1
  })
  if (Object.keys(contagem).length === 0) return null
  return Object.entries(contagem).sort((a, b) => b[1] - a[1])[0][0]
}

function formatoRepetido(historico, formato, n) {
  const ultimas = historico.slice(-n)
  return ultimas.length === n && ultimas.every(h => h.formato_escolhido === formato)
}

function escolherAleatorio(arr) {
  return arr[Math.floor(Math.random() * arr.length)]
}

function embaralhar(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}