import {EventosCarousel} from "../../components/carousel/index"
import { useEffect, useState, useMemo } from "react";
import {set, useForm} from "react-hook-form";
import "./CriarEventos.css";
import {Card, CardHeader, CardTitle, CardDescription} from "../../components/ui/card";
import { Carousel, CarouselContent, CarouselItem, CarouselPrevious, CarouselNext, useCarousel } from "../../components/ui/carousel";
import plantaBaixa from "../../assets/fotos/planta_baixa_residencial.png";
import { HeaderEvento } from "#components/header/header.jsx";
//ARRUMAR A LOGICA DOS SERVIÇOS DE SOMAR OS VALORES A QUANTIDADE TOTAL E DEPOIS
//APLICAR ÀS OUTRAS DIVS

export function CriarEvento() {


  const url ="http://localhost:3000";
  const [serv,setServ]=useState([]);
  const [prod, setProd] = useState([]);
  let quantidadeItens = 0;
  
  
  useEffect(()=>{
    const fetchServ = async ()=>{
    try {
      const response = await fetch(`${url}/servicos`);
      if(!response.ok)throw new Error("Erro ao buscar estoque");
      const data = await response.json();
      setServ(data);
    } catch (error) {
      console.error("Erro ao carregar estoque: ", error.message);

    }
  }
  const fetchProd = async ()=>{
    try {
      const response = await fetch(`${url}/prod`);
      if(!response.ok)throw new Error("Erro ao buscar estoque");
      const data = await response.json();
      setProd(data);
      
    } catch (error) {
      console.error("Erro ao carregar estoque: ", error.message);

    }
  }
    fetchServ();
    fetchProd();

  },[])

  const { register, handleSubmit, setValue, watch } = useForm({
    defaultValues: {
      servico:{
        nome:"Aluguel do espaço",
        valor_total: 4500,
        origem:"proprietario"

      },
      valor:4500
  }});
  const valorBase = watch("valor");
  const servicosContratados = watch("servico") || {};
  const decoracoesContratadas = watch("decoracao") || {};
  const bebidasContratadas = watch("bebida") || {};

  const valorTotalCalculado = useMemo(() => {
    let total = Number(valorBase) || 0;

    // Soma serviços
    Object.values(servicosContratados).forEach((s) => {
      if (s?.valor_total) {
        total += Number(s.valor_total) || 0;
      }
    });

    // Soma decorações
    Object.values(decoracoesContratadas).forEach((d) => {
      if (d?.valor_total) {
        total += Number(d.valor_total) || 0;
      }
    });

    // Soma bebidas
    Object.values(bebidasContratadas).forEach((b) => {
      if (b?.valor_total) {
        total += Number(b.valor_total) || 0;
      }
    });

    return total;
  }, [valorBase, servicosContratados, decoracoesContratadas, bebidasContratadas]);

const totalItens = useMemo(() => {
    let count = 0;

    Object.values(servicosContratados).forEach((s) => {
      if (s) count += Number(s.quantidade) || 0;
    });

    Object.values(decoracoesContratadas).forEach((d) => {
      if (d?.quantidade) count += Number(d.quantidade) || 0;
    });

    Object.values(bebidasContratadas).forEach((b) => {
      if (b?.quantidade) count += Number(b.quantidade) || 0;
    });

    return count;
  }, [servicosContratados, decoracoesContratadas, bebidasContratadas]);



  const onSubmit = async(data) => {
    /*try {
      const response = await fetch(`${url}/eventos`,{
        method:"POST",
        headers:{
          "Content-Type": "application/json",
        },
        body:JSON.stringify(data),
      })
    } catch (error) {
      console.log("Não foi possível organizar o evento", error.message);
    }*/
   const payload = {
      ...data,
      valor: valorTotalCalculado,
    };
    console.log("Dados do Evento:", payload);
  };



  return (
  <div>
    <HeaderEvento valorTotal = {valorTotalCalculado} qtdItens = {totalItens}></HeaderEvento>
  <form onSubmit={handleSubmit(onSubmit)} className="max-w-7xl mx-auto space-y-12 bg-white p-8 rounded-2xl shadow-xl border border-slate-100">
  <EventosCarousel /> 
  
  <label htmlFor="clientNome" >Digite seu nome</label> 
  <input id="clientNome" type="text" {...register("nome")} />

  <label htmlFor="clientDoc">Digite seu documento</label>
  <input type="text" id="clientDoc" placeholder="Documento do cliente" {...register("documento")} />
  
  <label htmlFor="eventDate">Data do evento</label>
  <input type="date" id="eventDate" {...register("data")} />
  <label htmlFor="conv">Quantidade de convidados</label>
  <input type="number" id="conv" {...register("qtd_pessoas")} />
  
  <label htmlFor="servicos">Quais serviços deseja contratar?</label>

  <div id="servicos"className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 ">

    {serv.map((s)=>{
    const atual = watch(`servico.${s.id}`);
    const qtd = atual?.quantidade || 0;
    const conv = watch ("qtd_pessoas")
    {
        
        return(
        
        <Card key={s.id}>
          <Carousel>

            <CarouselContent>
              {s.foto.map((f, index) => (
                <CarouselItem key={index}>
                  <img src={f} alt={`${s.nome} - ${index + 1}`} />
                </CarouselItem>
              ))}
            </CarouselContent>

          </Carousel>
          
        {
        
         s.qtd_bool&&(
          <>
          <CardHeader>
            <CardTitle>{s.nome}</CardTitle>
            <CardDescription>R$ {parseFloat(s.preco).toFixed(2)} por unidade</CardDescription>
          </CardHeader>
          <input type="number" min="0"value={qtd} onChange={(e)=>
          {
            const quantidade = Number(e.target.value);
            if(quantidade>0){
              setValue(`servico.${s.id}`,{
                nome: s.nome,
                quantidade: quantidade,
                valor_total: s.preco*quantidade,
                origem: s.origem
              });

            }else{
              setValue(`servico.${s.id}`, undefined);
            }
          }
          }/></>
         )}
         {
         !s.qtd_bool&&(
         <>
         <CardHeader>
            <CardTitle>{s.nome}</CardTitle>
            <CardDescription>R$ {parseFloat(s.preco).toFixed(2)}</CardDescription>
          </CardHeader>
         <input type="checkbox"
          id={`serv-${s.nome}`}
          onChange={(e) => {
            if (e.target.checked) {
              setValue(`servico.${s.id}`, {
                nome: s.nome,
                valor_total: s.preco,
                origem: s.origem
              });

            }
            else{
              setValue(`servico.${s.id}`, undefined);
              
            }
          }}
            />

            </>)}
            

        
        
          {
          s.por_pessoa&&s.qtd_bool&&(
            <>
             <CardHeader>
            <CardTitle>{s.nome}</CardTitle>
            <CardDescription>R$ {parseFloat(s.preco).toFixed(2)} por unidade</CardDescription>
          </CardHeader>
             <input type="checkbox"
          id={`serv-${s.nome}`}
          onChange={(e) => {
            if (e.target.checked) {
              setValue(`servico.${s.id}`, {
                nome: s.nome,
                qtd_conv: conv,
                valor_total: s.preco*conv,
                origem: s.origem
              });

            }
            else{
              setValue(`servico.${s.id}`, undefined);
              
            }
          }}
            /> 

            </>)}
          

          
          
          
      </Card>
     
      )
      
      
     
}})
  }
  
  </div>
  <label htmlFor="detalhes_evento">Detalhes do evento</label>
  <textarea id="detalhes_evento"  {...register("detalhes")}></textarea>
  
  
  <img src={plantaBaixa} className="w-200 items-center mx-auto"alt="Planta baixa do local" />

  <label htmlFor="selectedDecorations">Decorações disponíveis</label>

  <div id="selectedDecorations" className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 ">
    {prod.filter(p => p.decoracaoBool).map((p) => {
      const atual = watch(`decoracao.${p.id}`);
      const qtd = atual?.quantidade || 0;
      return (
      <div key={p.id}>
        <Card>
        <img src={p.foto} alt={p.nome} />
        <CardHeader>
          <CardTitle>{p.nome}</CardTitle>
        </CardHeader>
        <input type="number" id={`prod-${p.nome}`} value={qtd} onChange={e=>{
          const quantidade = Number(e.target.value);
          if(quantidade>0){
            setValue(`decoracao.${p.id}`,{
              nome:p.nome,
              quantidade: quantidade,
              valor_total: p.preco*quantidade
            })

          }else{
              setValue(`decoracao.${p.id}`, undefined);
            }
        }}/>
        <textarea id={`prod-${p.nome}-notes`} placeholder="Notas sobre a decoração" {...register(`decoracao.${p.id}.notas`)}></textarea>

        </Card>
        
        
      </div>
    )})}
  </div>
  
  
  <label htmlFor="bebida">Escolha as bebidas</label>
  <div id="bebida" className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 ">
    {
    prod.filter(p => p.bebidaBool).map((p) =>{
      const atual = watch(`bebida.${p.id}`);
      const qtd = atual?.quantidade || 0;
      return (
      <div key={p.id}>
        <Card>
        <img src={p.foto} alt={p.nome} />
        <CardHeader>
          <CardTitle>{p.nome}</CardTitle>
        </CardHeader>
        <input type="number" id={`prod-${p.nome}`} value={qtd} onChange={e=>{
          const quantidade = Number(e.target.value);
          if(quantidade>0){
            setValue(`bebida.${p.id}`,{
              nome:p.nome,
              quantidade: quantidade,
              valor_total: p.preco*quantidade
            })
 
          }else{
              setValue(`bebida.${p.id}`, undefined);
            }
        }}/>
 

        
        <textarea id={`prod-${p.nome}-notes`} placeholder="Notas sobre a bebida" {...register(`bebida.${p.id}.notas`)}></textarea>

        </Card>
        
        
      </div>
    )})}
  </div>
    <div id="pagamento">
  <label htmlFor="payment">Forma de pagamento</label>
  <select id="payment" 
  className="rounded-lg border border-gray-500 p-2 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none bg-white m-0.5" 
  {...register("forma_pagamento")}>
    <option value="boleto">Boleto</option>
    <option value="pix">Pix</option>
    <option value="cartao">Cartão</option>
  </select>
  <label htmlFor="installments">Número de parcelas</label>
  <input type="number" id="installments" placeholder="Número de parcelas" {...register("parcelas")} />
  <button onClick={() => handleSubmit}>Gerar contrato</button>
</div>
  
  </form>
  </div>
  );
    

}