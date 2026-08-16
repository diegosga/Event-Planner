import CarouselComponent from "../components/carousel";
import { useState } from "react";
import {useForm} from "react-hook-form";
import "./CriarEventos.css";

export function CriarEvento() {
  //gerar uma função que puxe os produtos e serviços do banco de dados
  //e os transforme em inputs de checkbox para o usuário selecionar  
  
  const { register, handleSubmit } = useForm();

  const onSubmit = (data) => {
    console.log(data);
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
  
  <label htmlFor="serviceQtd">Quais serviços deseja contratar?</label>



  <label htmlFor="selectedDecorations">Decorações selecionadas</label>
  <input type="text" id="selectedDecorations" placeholder="Decorações selecionadas" {...register("decoracoes")} />
  
  <label htmlFor="decorationQty">Quantidade de decorações</label>
  <input type="number" id="decorationQty" placeholder="Quantidade de decorações" {...register("quantidadeDecoracoes")} />
  <label htmlFor="decorationNotes">Notas sobre decorações</label>
  <textarea id="decorationNotes" placeholder="Notas sobre decorações" {...register("notasDecoracoes")}></textarea>
  <label htmlFor="drinkQty">Quantidade de bebidas</label>
  <input type="number" id="drinkQty" placeholder="Quantidade de bebidas" {...register("quantidadeBebidas")} />
  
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