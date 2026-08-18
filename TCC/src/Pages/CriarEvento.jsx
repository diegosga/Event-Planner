import CarouselComponent from "../components/carousel";
import { useEffect, useState } from "react";
import {useForm} from "react-hook-form";
import "./CriarEventos.css";
import {Card, CardHeader, CardTitle, CardDescription} from "../components/ui/card";
import { Carousel, CarouselContent, CarouselItem, CarouselPrevious, CarouselNext, useCarousel } from "../components/ui/carousel";
import plantaBaixa from "../assets/fotos/planta_baixa_residencial.png";

//ARRUMAR A LOGICA DOS SERVIÇOS DE SOMAR OS VALORES A QUANTIDADE TOTAL E DEPOIS
//APLICAR ÀS OUTRAS DIVS

export function CriarEvento() {


  const url ="localhost:3000";
  let serv = [];
  let prod = [];

  const fetchServ = async ()=>{
    try {
      const response = await fetch(`${url}/servicos`);
      if(!response.ok)throw new Error("Erro ao buscar estoque");
      const data = await response.json();
      serv = data;
    } catch (error) {
      console.error("Erro ao carregar estoque: ", error.message);

    }
  }
  const fetchProd = async ()=>{
    try {
      const response = await fetch(`${url}/prod`);
      if(!response.ok)throw new Error("Erro ao buscar estoque");
      const data = await response.json();
      prod = data;
    } catch (error) {
      console.error("Erro ao carregar estoque: ", error.message);

    }
  }
  useEffect(()=>{
    fetchServ();
    fetchProd();
  })

  const { register, handleSubmit } = useForm();

  const onSubmit = async(data) => {
    try {
      const response = await fetch(`${url}/eventos`,{
        method:"POST",
        headers:{
          "Content-Type": "application/json",
        },
        body:JSON.stringify(data),
      })
    } catch (error) {
      console.log("Não foi possível organizar o evento", error.message);
    }
  };

  return (
  <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4 p-4">
  <CarouselComponent /> 
  
  <label htmlFor="clientNome">Digite seu nome</label> 
  <input id="clientNome" type="text" {...register("clientNome")} />

  <label htmlFor="clientDoc">Digite seu documento</label>
  <input type="text" id="clientDoc" placeholder="Documento do cliente" {...register("clientDoc")} />
  
  <label htmlFor="eventDate">Data do evento</label>
  <input type="date" id="eventDate" {...register("eventoData")} />
  <label htmlFor="conv">Quantidade de convidados</label>
  <input type="number" id="conv" {...register("quantidadeConvidados")} />
  
  <label htmlFor="servicos">Quais serviços deseja contratar?</label>

  <div id="servicos">

    {serv.map((s)=>
    
    {
        let qtdBool = s.qtd_bool===true;   
        qtdBool?(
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

          <CardHeader>
            <CardTitle>{s.nome}</CardTitle>
            <CardDescription>{s.descricao}</CardDescription>
          </CardHeader>
          
          <input type="number" id={`serv-${s.nome}`} placeholder="Quantidade" onChange={e=>{
            const valor = s.preco;
            setValue("valor",valor*Number(e.target.value));
            setValue(`servicos.${s.nome}.quantidade`,Number(e.target.value));

          }}/>
          
          <input hidden {...register("valor")}/>
          <input hidden {...register(`servicos.${s.nome}.quantidade`)}/>
      </Card>
      ):(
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
          <CardHeader>
            <CardTitle>{s.nome}</CardTitle>
            <CardDescription>{s.descricao}</CardDescription>
          </CardHeader>
          
          <input type="checkbox" id={`serv-${s.nome}`} onChange={e=>{
            const valor = s.preco;
            setValue("valor",valor);
            setValue(`servicos.${s.nome}`,s.nome);

          }}/>
          
          <input hidden {...register("valor")}/>
          <input hidden {...register(`servicos.${s.nome}`)}/>
      </Card>
      )
      }
      )
      }
    

  </div>

  <label htmlFor="decorationNotes">Detalhes do evento</label>
  <textarea id="detalhes_evento"  {...register("detalhes")}></textarea>
  
  <img src={plantaBaixa} alt="Planta baixa do local" />

  <label htmlFor="selectedDecorations">Decorações disponíveis</label>

  <div id="selectedDecorations">
    {prod.filter(p => p.decoracaoBool).map((p) => (
      <div key={p.id}>
        <Card>
        <img src={p.foto} alt={p.nome} />
        <CardHeader>
          <CardTitle>{p.nome}</CardTitle>
        </CardHeader>
        <input type="number" id={`prod-${p.nome}`}
        onChange={e=>{
          setValue(`decoracoes.${p.nome}.quantidade`,Number(e.target.value));
          setValue("valor",p.preco*Number(e.target.value));
        }}/>
        <input hidden {...register("valor")}/>
        <input hidden {...register(`decoracoes.${p.nome}.quantidade`)}/>
        <textarea id={`prod-${p.nome}-notes`} placeholder="Notas sobre a decoração" {...register(`decoracoes.${p.nome}.notas`)}></textarea>

        </Card>
        
        
      </div>
    ))}
  </div>
  
  
  <label htmlFor="bebida">Escolha as bebidas</label>
  <div id="bebida">
    {prod.filter(p => !p.decoracaoBool).map((p) => (
      <div key={p.id}>
        <Card>
        <img src={p.foto} alt={p.nome} />
        <CardHeader>
          <CardTitle>{p.nome}</CardTitle>
        </CardHeader>
        <input type="number" id={`prod-${p.nome}`} {...register(`bebidas.${p.nome}.quantidade`)} />
        <textarea id={`prod-${p.nome}-notes`} placeholder="Notas sobre a bebida" {...register(`bebidas.${p.nome}.notas`)}></textarea>

        </Card>
        
        
      </div>
    ))}
  </div>

  <label htmlFor="payment">Forma de pagamento</label>
  <select id="payment" {...register("formaPagamento")}>
    <option value="boleto">Boleto</option>
    <option value="pix">Pix</option>
    <option value="cartao">Cartão</option>
  </select>
  <label htmlFor="installments">Número de parcelas</label>
  <input type="number" id="installments" placeholder="Número de parcelas" {...register("numeroParcelas")} />
  <button onClick={() => setContractOpen(!contratoBool)}>Gerar contrato</button>
  <button onClick={() => setBoletoOpen(!boletoBool)}>Pagar</button>

  
  </form>
  );
    

}