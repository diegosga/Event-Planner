import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { jwtDecode } from "jwt-decode";
import dayjs from "dayjs";
import { createClient } from "@supabase/supabase-js";
import { AuthContext } from "#hooks/useAuth.jsx";
import { Button } from "../../components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../components/ui/card";
import "./CriarEventos.css";
import gerarContrato from "./gerarContrato";
import { uploadArquivoPublico } from "#lib/supabaseStorage.js";
const API_URL = "http://localhost:3000";
const CONTRATOS_BUCKET = "Contrato";



import fotoSalao1 from "../../assets/fotos/salao-para-casamento.jpg";
import fotoSalao2 from "../../assets/fotos/images.jpg";
import fotoSalao3 from "../../assets/fotos/6-1024x640.webp";
import fotoFallback from "../../assets/fotos/salao-para-casamento.jpg";

const FOTOS_CASA_EVENTOS = [
  { src: fotoSalao1, alt: "Salão principal decorado para casamento", legenda: "Salão Principal" },
  { src: fotoSalao2, alt: "Espaço amplo para eventos", legenda: "Espaço para Eventos" },
  { src: fotoSalao3, alt: "Salão de festas iluminado", legenda: "Salão de Festas" },
];

const LOCAIS_PREDEFINIDOS = [
  "Salão Principal",
  "Salão Pequeno",
  "Área Externa / Jardim",
  "Espaço Gourmet",
  "Terraço",
  "Outro (descrever nas observações)",
];

const inputCls =
  "w-full rounded-lg border border-gray-300 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none";

const FORMAS_PAGAMENTO = [
  { value: "PIX", label: "Pix", permiteParcelas: false },
  { value: "BOLETO", label: "Boleto", permiteParcelas: true },
  { value: "CARTAO", label: "Cartão", permiteParcelas: true },
  { value: "TRANSFERENCIA", label: "Transferência", permiteParcelas: true },
];

const ALTURA_SERVICOS_PX = 704; // 44rem: altura da lista recolhida

const ehAluguelDoEspaco = (servico) =>
  servico.nome?.trim().toLowerCase() === "aluguel do espaço";

function extrairClienteId(token, decoded) {
  const sub = decoded?.sub ?? (() => {
    try {
      return token ? jwtDecode(token)?.sub : undefined;
    } catch {
      return undefined;
    }
  })();
  const id = Number(sub);
  return Number.isFinite(id) && id > 0 ? id : null;
}


export function CriarEvento() {
  const { token, decoded } = useContext(AuthContext);

  const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
  {
  global:{
    headers:{
      Authorization: token 
    }
  }
  }
);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      nome: "",
      qtd_conv: "",
      local: LOCAIS_PREDEFINIDOS[0],
      dataEvento: "",
      hora_inicio: "",
      hora_termino: "",
      acessibilidade: "",
      detalhes: "",
      formaPagamento: "PIX",
      parcelas: "1",
    },
  });

  const [servicos, setServicos] = useState([]);
  const [carregandoServicos, setCarregandoServicos] = useState(true);
  const [filtroTipo, setFiltroTipo] = useState("");
  const [selecionados, setSelecionados] = useState({});
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  const [contrato, setContrato] = useState("");
  const [contratoAberto, setContratoAberto] = useState(false);
  const [fotoAtual, setFotoAtual] = useState(0);


  const formaPagamento = watch("formaPagamento");
  const permiteParcelas =
    FORMAS_PAGAMENTO.find((f) => f.value === formaPagamento)?.permiteParcelas ?? false;

  const visualizarContratoEmNovaAba = (html) => {
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const blobUrl = URL.createObjectURL(blob);
    window.open(blobUrl, "_blank", "noopener,noreferrer");
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
  };


  useEffect(() => {
    const id = setInterval(
      () => setFotoAtual((prev) => (prev + 1) % FOTOS_CASA_EVENTOS.length),
      4000
    );
    return () => clearInterval(id);
  }, []);

  const qtdConvidados = Number(watch("qtd_conv")) || 0;

  useEffect(() => {
    const buscarServicos = async () => {
      setCarregandoServicos(true);
      try {
        const response = await fetch(`${API_URL}/servicos`, {
          headers: token ? { Authorization: token } : {},
        });
        if (!response.ok) throw new Error("Erro ao buscar serviços");
        const data = await response.json();
        setServicos(Array.isArray(data) ? data.filter((s) => s.disponivel !== false) : []);
      } catch (e) {
        setErro(e.message);
      } finally {
        setCarregandoServicos(false);
      }
    };
    buscarServicos();
  }, [token]);

  // Aluguel do espaço é obrigatório: assim que os serviços chegam, só o
  // serviço "Aluguel do espaço" já entra pré-selecionado.
  useEffect(() => {
    const aluguel = servicos.filter(ehAluguelDoEspaco);
    if (aluguel.length === 0) return;
    setSelecionados((prev) => {
      let mudou = false;
      const novo = { ...prev };
      for (const s of aluguel) {
        if (!novo[s.id]) {
          novo[s.id] = { servico: s, quantidade: 1, unidade: "un", descricao: "" };
          mudou = true;
        }
      }
      return mudou ? novo : prev;
    });
  }, [servicos]);

  const tiposServico = useMemo(
    () => [...new Set(servicos.map((s) => s.tipo || "Outros"))].sort((a, b) => a.localeCompare(b)),
    [servicos]
  );

  // Serviços agrupados por tipo (respeitando o filtro escolhido).
  const gruposServicos = useMemo(
    () =>
      tiposServico
        .filter((t) => !filtroTipo || t === filtroTipo)
        .map((t) => [t, servicos.filter((s) => (s.tipo || "Outros") === t)]),
    [servicos, tiposServico, filtroTipo]
  );

  // A lista de serviços fica recolhida até uma altura máxima; o botão
  // "Mostrar mais" revela o restante. Só aparece se o conteúdo passar disso.
  const conteudoServicosRef = useRef(null);
  const [servicosExpandidos, setServicosExpandidos] = useState(false);
  const [servicosExcedem, setServicosExcedem] = useState(false);
  useEffect(() => {
    const el = conteudoServicosRef.current;
    if (!el) return;
    const medir = () => setServicosExcedem(el.offsetHeight > ALTURA_SERVICOS_PX);
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, [carregandoServicos, servicos.length]);

  const toggleServico = (servico) => {
    // Aluguel do espaço é obrigatório: já entra selecionado assim que os
    // serviços carregam e não pode ser desmarcado pelo cliente.
    if (ehAluguelDoEspaco(servico)) return;
    setSelecionados((prev) => {
      if (prev[servico.id]) {
        const copia = { ...prev };
        delete copia[servico.id];
        return copia;
      }
      return {
        ...prev,
        [servico.id]: {
          servico,
          quantidade: 1,
          unidade: servico.tipo === "Aluguel" ? "un" : servico.porPessoa ? "por pessoa" : "un",
          descricao: "",
        },
      };
    });
  };

  const atualizarItem = (id, campo, valor) => {
    setSelecionados((prev) => ({
      ...prev,
      [id]: { ...prev[id], [campo]: valor },
    }));
  };

  const itensCalculados = useMemo(
    () =>
      Object.values(selecionados).map(({ servico, quantidade, unidade, descricao }) => {
        // Serviço do tipo "Aluguel" entra direto no valor proposto: não tem
        // quantidade/unidade editável, o preço base já é o total do item.
        const isAluguel = servico.tipo === "Aluguel";
        const qtd = isAluguel ? 1 : Math.max(0, Number(quantidade) || 0);
        const precoUnitario = Number(servico.precoBase) || 0;
        const multiplicador = isAluguel ? 1 : servico.porPessoa ? Math.max(0, qtdConvidados) : 1;
        const valorTotal = precoUnitario * qtd * multiplicador;
        return {
          servicoId: servico.id,
          fornecedorId: servico.organizacaoId,
          nome:servico.nome,
          descricao: descricao?.trim() ?? "",
          quantidade: qtd,
          unidade: isAluguel ? "un" : unidade || "un",
          precoUnitario,
          valorTotal,
        };
      }),
    [selecionados, qtdConvidados]
  );

  // Valor Total do evento (valorProposto): soma em tempo real dos serviços.
  const valorProposto = useMemo(
    () => itensCalculados.reduce((acc, i) => acc + i.valorTotal, 0),
    [itensCalculados]
  );


  const onSubmit = async (data) => {
    setErro("");
    setSucesso("");
    setContrato("");
    setContratoAberto(false);

    const clienteId = extrairClienteId(token, decoded);
    if (!clienteId) {
      setErro("Sessão inválida: não foi possível identificar o cliente (sub do token).");
      return;
    }
    if (itensCalculados.length === 0) {
      setErro("Selecione pelo menos um serviço para o evento.");
      return;
    }
    if (data.hora_inicio && data.hora_termino && data.hora_termino <= data.hora_inicio) {
      setErro("O horário de término deve ser posterior ao horário de início.");
      return;
    }
    const formaPagamentoInfo = FORMAS_PAGAMENTO.find((f) => f.value === data.formaPagamento);
    const totalParcelas = formaPagamentoInfo?.permiteParcelas ? Number(data.parcelas) : 1;
    if (formaPagamentoInfo?.permiteParcelas && (!totalParcelas || totalParcelas < 1)) {
      setErro("Informe o total de parcelas para boleto ou cartão.");
      return;
    }

    setEnviando(true);
    try {
      const agora = dayjs().format("DD/MM/YYYY HH:mm:ss");
      const dataEventoFmt = dayjs(data.dataEvento).format("DD/MM/YYYY");

      const itensBase = itensCalculados.map((i) => ({
        servicoId: i.servicoId,
        fornecedorId: Number(i.fornecedorId) ,
        nome:i.nome,
        descricao: i.descricao,
        quantidade: i.quantidade,
        unidade: i.unidade,
        precoUnitario: i.precoUnitario,
        total: i.valorTotal,
        criadoEm: agora,
      }));

      const eventoResumo = {
        nome: data.nome,
        local: data.local,
        dataEvento: dataEventoFmt,
        horarioInicio: data.hora_inicio,
        horarioTermino: data.hora_termino,
        quantidadeConvidados: Number(data.qtd_conv),
        necessidadeAcessibilidade: data.acessibilidade || "",
        detalhes: data.detalhes || "",
      };

      const contrato =await gerarContrato({
        evento: eventoResumo,
        itens: itensCalculados,
        valorTotal: valorProposto,
        emitidoEm: agora,
      });

      const urlContrato = await uploadArquivoPublico({
        token,
        bucket:CONTRATOS_BUCKET,
        arquivo:contrato,
        pasta: `contratos/${clienteId}`

      });
      setContrato(contrato);

      const eventoPayload = {
        clienteId,
        nome: data.nome,
        quantidadeConvidados: Number(data.qtd_conv),
        local: data.local,
        dataEvento: dataEventoFmt,
        horarioInicio: data.hora_inicio,
        horarioTermino: data.hora_termino,
        necessidadeAcessibilidade: data.acessibilidade || "",
        status: "RASCUNHO",
        detalhes: data.detalhes || "",
        valorProposto: Number(valorProposto.toFixed(2)),
        contratoUrl: urlContrato,
        criadoEm: agora,
        atualizadoEm: agora,
      };

      const respEvento = await fetch(`${API_URL}/eventos`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: token } : {}),
        },
        body: JSON.stringify(eventoPayload),
      });
      if (!respEvento.ok) {
        const text = await respEvento.text();
        throw new Error(text || "Erro ao criar o evento");
      }
      const eventoCriado = await respEvento.json();
      const eventoId = Number(eventoCriado.id);
      if (!Number.isFinite(eventoId)) throw new Error("API não retornou o id do evento criado.");

      // B. Vinculação dos itens/serviços (uma requisição por item, pois
      // o endpoint POST /itens-evento persiste um item por vez).
      await Promise.all(
        itensBase.map(async (item) => {
          const resp = await fetch(`${API_URL}/itens-evento`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(token ? { Authorization: token } : {}),
            },
            body: JSON.stringify({ ...item, eventoId }),
          });
          if (!resp.ok) {
            const text = await resp.text();
            throw new Error(text || `Erro ao vincular o item "${item.descricao}"`);
          }
          return resp.json();
        })
      );

      // C. Registro da forma de pagamento escolhida (tabela Pagamento).
      // Representa o método/parcelamento combinado na contratação; as
      // cobranças de cada parcela em si são solicitadas depois, durante a
      // fase de execução do evento (ver tela "Acompanhar evento").
      const pagamentoPayload = {
        eventoId,
        numeroParcela: 1,
        totalParcelas,
        valor: Number(valorProposto.toFixed(2)),
        status: "PENDENTE",
        metodo: formaPagamentoInfo?.label ?? data.formaPagamento,
        registradoPorId: clienteId,
      };
      const respPagamento = await fetch(`${API_URL}/pagamentos`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: token } : {}),
        },
        body: JSON.stringify(pagamentoPayload),
      });
      if (!respPagamento.ok) {
        const text = await respPagamento.text();
        throw new Error(text || "Erro ao registrar a forma de pagamento");
      }

      setSucesso(`Evento #${eventoId} criado com sucesso! Contrato e forma de pagamento registrados.`);
      reset();
      setSelecionados({});
    } catch (e) {
      setErro(e.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-8">
      {/* Barra fixa no topo com o valor proposto */}
      <div className="max-w-5xl mx-auto mb-4 sticky top-2 z-20">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-500 to-amber-600 px-5 py-4 shadow-lg text-white">
          <div>
            <p className="text-xs uppercase tracking-widest text-amber-100">
              Valor proposto
            </p>
            <p className="text-3xl font-extrabold">
              R$ {valorProposto.toFixed(2)}
            </p>
            <p className="text-xs text-amber-100">
              {itensCalculados.length === 0
                ? "Nenhum serviço selecionado"
                : `${itensCalculados.length} ${
                    itensCalculados.length === 1 ? "serviço" : "serviços"
                  } selecionado(s)${
                    qtdConvidados > 0 ? ` · ${qtdConvidados} convidados` : ""
                  }`}
            </p>
          </div>
          
        </div>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="max-w-5xl mx-auto space-y-6 bg-white p-6 rounded-2xl shadow-xl border border-slate-100"
      >
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Criar Evento</h1>
          <p className="text-sm text-gray-500">
            Preencha os dados, selecione os serviços e envie a solicitação.
          </p>
        </div>

        {erro && (
          <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg border border-red-200">
            {erro}
          </div>
        )}
        {sucesso && (
          <div className="bg-green-50 text-green-600 text-sm p-3 rounded-lg border border-green-200 space-y-2">
            <p>{sucesso}</p>
            {contrato && (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => visualizarContratoEmNovaAba(contrato)}
                  className="text-amber-700 underline font-medium"
                >
                  Abrir contrato em nova aba
                </button>
                <button
                  type="button"
                  onClick={() => setContratoAberto((prev) => !prev)}
                  className="text-amber-700 underline font-medium"
                >
                  {contratoAberto ? "Ocultar prévia do contrato" : "Ver prévia do contrato aqui"}
                </button>
              </div>
            )}
            {contratoAberto && contrato && (
              <iframe
                title="Prévia do contrato"
                srcDoc={contrato}
                className="w-full h-[70vh] rounded-lg border border-green-200 bg-white"
              />
            )}
          </div>
        )}

        {/* Carrossel com fotos genéricas da casa de eventos — antes do formulário */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 shadow-sm">
          <div className="relative">
            <img
              src={FOTOS_CASA_EVENTOS[fotoAtual].src}
              alt={FOTOS_CASA_EVENTOS[fotoAtual].alt}
              className="h-64 sm:h-80 w-full object-cover transition-all duration-500"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-4 pt-10">
              <p className="text-white text-lg font-bold">
                {FOTOS_CASA_EVENTOS[fotoAtual].legenda}
              </p>
              <p className="text-white/80 text-xs">
                Conheça nossos espaços — escolha o local ideal para seu evento
              </p>
            </div>
            <button
              type="button"
              aria-label="Foto anterior"
              onClick={() =>
                setFotoAtual(
                  (prev) =>
                    (prev - 1 + FOTOS_CASA_EVENTOS.length) %
                    FOTOS_CASA_EVENTOS.length
                )
              }
              className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/50 text-white w-10 h-10 text-xl hover:bg-black/70"
            >
              ‹
            </button>
            <button
              type="button"
              aria-label="Próxima foto"
              onClick={() =>
                setFotoAtual((prev) => (prev + 1) % FOTOS_CASA_EVENTOS.length)
              }
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/50 text-white w-10 h-10 text-xl hover:bg-black/70"
            >
              ›
            </button>
          </div>
          <div className="flex items-center justify-center gap-2 bg-slate-50 py-3">
            {FOTOS_CASA_EVENTOS.map((f, idx) => (
              <button
                key={f.legenda}
                type="button"
                aria-label={`Ir para ${f.legenda}`}
                onClick={() => setFotoAtual(idx)}
                className={`h-2.5 rounded-full transition-all ${
                  idx === fotoAtual
                    ? "w-8 bg-amber-500"
                    : "w-2.5 bg-slate-300 hover:bg-slate-400"
                }`}
              />
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2 p-2 bg-slate-50 pt-0">
            {FOTOS_CASA_EVENTOS.map((f, idx) => (
              <button key={f.legenda} type="button" onClick={() => setFotoAtual(idx)}>
                <img
                  src={f.src}
                  alt={f.alt}
                  className={`h-16 sm:h-20 w-full object-cover rounded-lg border-2 transition ${
                    idx === fotoAtual
                      ? "border-amber-500 ring-2 ring-amber-200"
                      : "border-transparent opacity-70 hover:opacity-100"
                  }`}
                />
              </button>
            ))}
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Dados do evento</CardTitle>
            <CardDescription>Informações básicas da solicitação</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2 sm:col-span-2">
              <label htmlFor="nome" className="text-sm font-medium">
                Nome do Evento
              </label>
              <input
                id="nome"
                type="text"
                placeholder="Ex: Aniversário de 50 anos"
                className={inputCls}
                {...register("nome", { required: "Nome é obrigatório" })}
              />
              {errors.nome && (
                <span className="text-red-500 text-xs">{errors.nome.message}</span>
              )}
            </div>

            <div className="space-y-2">
              <label htmlFor="qtd_conv" className="text-sm font-medium">
                Número de Convidados
              </label>
              <input
                id="qtd_conv"
                type="number"
                min="1"
                placeholder="Ex: 100"
                className={inputCls}
                {...register("qtd_conv", {
                  required: "Informe a quantidade de convidados",
                  min: { value: 1, message: "Mínimo de 1 convidado" },
                })}
              />
              {errors.qtd_conv && (
                <span className="text-red-500 text-xs">{errors.qtd_conv.message}</span>
              )}
            </div>

            <div className="space-y-2">
              <label htmlFor="local" className="text-sm font-medium">
                Local do Evento
              </label>
              <select id="local" className={inputCls} {...register("local", { required: true })}>
                {LOCAIS_PREDEFINIDOS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label htmlFor="dataEvento" className="text-sm font-medium">
                Data do Evento
              </label>
              <input
                id="dataEvento"
                type="date"
                className={inputCls}
                {...register("dataEvento", { required: "Data é obrigatória" })}
              />
              {errors.dataEvento && (
                <span className="text-red-500 text-xs">{errors.dataEvento.message}</span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="hora_inicio" className="text-sm font-medium">
                  Horário de Início
                </label>
                <input
                  id="hora_inicio"
                  type="time"
                  className={inputCls}
                  {...register("hora_inicio", { required: "Início é obrigatório" })}
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="hora_termino" className="text-sm font-medium">
                  Horário de Término
                </label>
                <input
                  id="hora_termino"
                  type="time"
                  className={inputCls}
                  {...register("hora_termino", { required: "Término é obrigatório" })}
                />
              </div>
            </div>

            <div className="space-y-2 sm:col-span-2">
              <label htmlFor="acessibilidade" className="text-sm font-medium">
                Acessibilidade
              </label>
              <textarea
                id="acessibilidade"
                rows={3}
                placeholder="Descreva necessidades de acessibilidade (rampa, intérprete de Libras, etc.)"
                className={inputCls}
                {...register("acessibilidade")}
              />
            </div>

            <div className="space-y-2 sm:col-span-2">
              <label htmlFor="detalhes" className="text-sm font-medium">
                Detalhes do evento
              </label>
              <textarea
                id="detalhes"
                rows={3}
                placeholder="Detalhes adicionais sobre o evento"
                className={inputCls}
                {...register("detalhes")}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Serviços</CardTitle>
            <CardDescription>
              Selecione os serviços e defina sua preferência. 
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {tiposServico.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {["", ...tiposServico].map((t) => (
                  <button
                    key={t || "todos"}
                    type="button"
                    onClick={() => {
                      setFiltroTipo(t);
                      setServicosExpandidos(false);
                    }}
                    className={`rounded-full border px-3 py-1 text-sm transition-colors ${
                      filtroTipo === t
                        ? "border-amber-500 bg-amber-500 text-white"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {t || "Todos"}
                  </button>
                ))}
              </div>
            )}

            {carregandoServicos ? (
              <p className="text-sm text-gray-500">Carregando serviços...</p>
            ) : servicos.length === 0 ? (
              <p className="text-sm text-gray-500">Nenhum serviço disponível.</p>
            ) : (
              <div>
              <div
                className="relative overflow-hidden"
                style={servicosExpandidos ? undefined : { maxHeight: ALTURA_SERVICOS_PX }}
              >
              <div ref={conteudoServicosRef} className="space-y-8">
                {gruposServicos.map(([tipo, lista]) => (
                  <section key={tipo} className="space-y-3">
                    <h3 className="border-b border-slate-200 pb-1 text-lg font-semibold text-slate-800">
                      {tipo}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {lista.map((s) => {
                  const sel = selecionados[s.id];
                  const calc = itensCalculados.find((i) => i.servicoId === s.id);
                  const foto = s.fotoUrl || fotoFallback;
                  // Só mostra Qtd./Unidade quando o backend confirma que o
                  // serviço está vinculado a um item do estoque
                  // (`controlaEstoque`, calculado em servicos.service.ts a
                  // partir da relação Servico-ItemEstoque). Sem esse vínculo,
                  // Aluguel ou preço por pessoa, o serviço é avulso e só
                  // pede a descrição.
                  const semQtdUnidade = s.porPessoa || s.tipo === "Aluguel" || !s.controlaEstoque;
                  const isAluguel = ehAluguelDoEspaco(s);
                  return (
                    <div
                      key={s.id}
                      onClick={() => toggleServico(s)}
                      className={`overflow-hidden rounded-2xl border-2 bg-white shadow-md transition-all ${
                        isAluguel ? "cursor-default" : "cursor-pointer hover:shadow-xl hover:-translate-y-0.5"
                      } ${
                        sel
                          ? "border-amber-500 ring-2 ring-amber-200"
                          : "border-slate-200"
                      }`}
                    >

                      <div className="relative">
                        <div className="absolute inset-x-0 top-0 bg-gradient-to-b from-black/80 to-transparent px-4 pt-10 pb-10">
                          <p className="text-white text-lg font-bold absolute bottom-12 leading-tight">
                            {s.nome}
                          </p>
                          <p className="text-white/80 text-xs absolute bottom-8">
                            {s.organizacao?.nome || "Fornecedor"}
                          </p>
                        </div>
                        <img
                          src={foto}
                          alt={s.nome}
                          onError={(e) => {
                            e.currentTarget.src = fotoFallback;
                          }}
                          className="h-52 w-full object-cover"
                        />
                        <span
                          className={`absolute top-43 left-3 rounded-full px-3 py-1 text-s font-bold shadow ${
                            sel
                              ? "bg-amber-500 text-white"
                              : "bg-black/60 text-white"
                          }`}
                        >
                          {isAluguel ? "✓ Incluso" : sel ? "✓ Selecionado" : "Incluir Serviço"}
                        </span>
                        
                        
                      

                      {/* Corpo do card */}
                      <div
                        className={`p-4 space-y-3 ${sel ? "bg-amber-50/60" : ""}`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-between">
                          
                          <span className="text-sm font-bold text-slate-800">
                            R$ {Number(s.precoBase).toFixed(2)}
                            {s.porPessoa ? (
                              <span className="font-normal text-slate-500"> /pessoa</span>
                            ) : null}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">

                            {
                              !semQtdUnidade&&(
                            <span className="text-xs font-medium text-slate-600">
                              Qtd.
                            </span>)
                            }
                            <input
                              type={semQtdUnidade?"hidden":"number"}
                              min="0"
                              step="1"
                              disabled={!sel}
                              value={sel?.quantidade ?? 1}
                              onChange={(e) =>
                                atualizarItem(s.id, "quantidade", e.target.value)
                              }
                              className="w-full rounded-lg border border-gray-300 p-2 text-sm disabled:bg-gray-100"
                            />
                          </div>
                          <div className="space-y-1">
                            {
                              !semQtdUnidade&&(
                            <span className="text-xs font-medium text-slate-600">
                              Unidade
                            </span>)
                            }
                            <input
                              type={semQtdUnidade?"hidden":"text"}
                              disabled={!sel}
                              value={sel?.unidade ?? "un"}
                              onChange={(e) =>
                                atualizarItem(s.id, "unidade", e.target.value)
                              }
                              className="w-full rounded-lg border border-gray-300 p-2 text-sm disabled:bg-gray-100"
                            />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <span className="text-xs font-medium text-slate-600">
                            Especifique os detalhes do serviço
                          </span>
                          <textarea
                            rows={3}
                            disabled={!sel}
                            value={sel?.descricao ?? ""}
                            placeholder={
                              `Ex: Detalhes do serviço ${s.nome}...`
                            }
                            onChange={(e) =>
                              atualizarItem(s.id, "descricao", e.target.value)
                            }
                            className="w-full rounded-lg border border-gray-300 p-2 text-sm resize-y focus:ring-2 focus:ring-amber-500 focus:outline-none disabled:bg-gray-100"
                          />
                        </div>
                        </div>

                        <div className="flex items-center justify-between border-t border-slate-200 pt-3">
                          <span className="text-xs text-slate-500 pl-5 pb-2">Subtotal</span>
                          <span className="text-base font-extrabold text-amber-700 pr-5 pb-2">
                            {calc ? `R$ ${calc.valorTotal.toFixed(2)}` : ""}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
                    </div>
                  </section>
                ))}
              </div>
              {servicosExcedem && !servicosExpandidos && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-white to-transparent" />
              )}
              </div>
              {servicosExcedem && (
                <Button
                  type="button"
                  onClick={() => setServicosExpandidos((v) => !v)}
                  className="mx-auto mt-4 block bg-amber-600 text-white hover:bg-amber-700"
                >
                  {servicosExpandidos ? "Mostrar menos" : "Mostrar mais serviços"}
                </Button>
              )}
              </div>
            )}

            <div className="flex items-center justify-end">
              <p className="text-lg font-bold text-slate-800">
                Valor Total: R$ {valorProposto.toFixed(2)}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Forma de pagamento</CardTitle>
            <CardDescription>
              Escolha como pretende pagar o valor proposto. Se optar por boleto ou
              cartão, informe também o total de parcelas.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {FORMAS_PAGAMENTO.map((forma) => (
                <label
                  key={forma.value}
                  className={`flex items-center gap-2 cursor-pointer rounded-lg border-2 p-3 text-sm font-medium transition-colors ${
                    formaPagamento === forma.value
                      ? "border-amber-500 bg-amber-50 text-amber-800"
                      : "border-gray-200 text-slate-700 hover:border-gray-300"
                  }`}
                >
                  <input
                    type="radio"
                    value={forma.value}
                    className="h-4 w-4 accent-amber-500"
                    {...register("formaPagamento", { required: true })}
                  />
                  {forma.label}
                </label>
              ))}
            </div>

            {permiteParcelas && (
              <div className="space-y-2 sm:max-w-xs">
                <label htmlFor="parcelas" className="text-sm font-medium">
                  Total de parcelas
                </label>
                <input
                  id="parcelas"
                  type="number"
                  min="1"
                  step="1"
                  placeholder="Ex: 3"
                  className={inputCls}
                  {...register("parcelas", {
                    required: permiteParcelas ? "Informe o total de parcelas" : false,
                    min: { value: 1, message: "Mínimo de 1 parcela" },
                  })}
                />
                {errors.parcelas && (
                  <span className="text-red-500 text-xs">{errors.parcelas.message}</span>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Button
            type="button"
            disabled={enviando}
            onClick={handleSubmit(onSubmit)}
            className="bg-white text-amber-700 hover:bg-amber-50 font-bold shadow"
          >
            {enviando ? "Enviando..." : "Solicitar evento"}
          </Button>
      </form>
    </div>
  );
}
