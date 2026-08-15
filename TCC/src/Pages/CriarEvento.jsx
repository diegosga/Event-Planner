import CarouselComponent from "../components/carousel";
import { useState } from "react";
export function CriarEvento() {
  const [conv, setConv] = useState(80);
  const [serviceQtd, setServiceQty] = useState();
  const [selectedDecorations, setSelectedDecorations] = useState();
  const [decorationQty, setDecorationQty] = useState();
  const [decorationNotes, setDecorationNotes] = useState("");
  const [decorationItemNotes, setDecorationItemNotes] = useState();
  const [clientNome, setClientNome] = useState("");
  const [clientDoc, setClientDoc] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [drinkQty, setDrinkQty] = useState();
  const [payment, setPayment] = useState("boleto");
  const [installments, setInstallments] = useState("1");
  const [contractOpen, setContractOpen] = useState(false);
  const [boletoOpen, setBoletoOpen] = useState(false);
  const [pixOpen, setPixOpen] = useState(false);
  const [cardOpen, setCardOpen] = useState(false);

  return (
  <div>
  <CarouselComponent />  
  <input type="text" placeholder="Nome do cliente" value={clientNome} onChange={(e) => setClientNome(e.target.value)} />
  <input type="text" placeholder="Documento do cliente" value={clientDoc} onChange={(e) => setClientDoc(e.target.value)} />
  <input type="date" placeholder="Data do evento" value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
  <input type="number" placeholder="Quantidade de convidados" value={conv} onChange={(e) => setConv(e.target.value)} />
  
  <input type="number" placeholder="Quantidade de serviços" value={serviceQtd} onChange={(e) => setServiceQty(e.target.value)} />
  
  <input type="text" placeholder="Decorações selecionadas" value={selectedDecorations} onChange={(e) => setSelectedDecorations(e.target.value)} />
  
  <input type="number" placeholder="Quantidade de decorações" value={decorationQty} onChange={(e) => setDecorationQty(e.target.value)} />
  <textarea placeholder="Notas sobre decorações" value={decorationNotes} onChange={(e) => setDecorationNotes(e.target.value)}></textarea>
  <textarea placeholder="Notas sobre itens de decoração" value={decorationItemNotes} onChange={(e) => setDecorationItemNotes(e.target.value)}></textarea>
  <input type="number" placeholder="Quantidade de bebidas" value={drinkQty} onChange={(e) => setDrinkQty(e.target.value)} />
  <select value={payment} onChange={(e) => setPayment(e.target.value)}>
    <option value="boleto">Boleto</option>
    <option value="pix">Pix</option>
    <option value="cartao">Cartão</option>
  </select>
  <input type="number" placeholder="Número de parcelas" value={installments} onChange={(e) => setInstallments(e.target.value)} />
  <button onClick={() => setContractOpen(!contractOpen)}>Abrir contrato</button>
  <button onClick={() => setBoletoOpen(!boletoOpen)}>Abrir boleto</button>
  <button onClick={() => setPixOpen(!pixOpen)}>Abrir Pix</button>
  <button onClick={() => setCardOpen(!cardOpen)}>Abrir cartão</button>
  {contractOpen && <div>Contrato aberto</div>}
  {boletoOpen && <div>Boleto aberto</div>}
  {pixOpen && <div>Pix aberto</div>}
  {cardOpen && <div>Cartão aberto</div>}
  </div>
  );
    

}