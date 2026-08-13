function CriarEvento() {
  const [conv, setConv] = useState(80);
  const [serviceQtd, setServiceQty] = useState();
  const [selectedDecorations, setSelectedDecorations] = useState();
  const [decorationQty, setDecorationQty] = useState();
  const [decorationNotes, setDecorationNotes] = useState("");
  const [decorationItemNotes, setDecorationItemNotes] = useState();
  const [clientName, setClientName] = useState("");
  const [clientDoc, setClientDoc] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [drinkQty, setDrinkQty] = useState();
  const [payment, setPayment] = useState("boleto");
  const [installments, setInstallments] = useState("1");
  const [contractOpen, setContractOpen] = useState(false);
  const [boletoOpen, setBoletoOpen] = useState(false);
  const [pixOpen, setPixOpen] = useState(false);
  const [cardOpen, setCardOpen] = useState(false);

}