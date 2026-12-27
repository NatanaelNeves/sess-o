import { useEffect, useState } from "react";

/** O Lumi articulado, baixado à parte: nada aparece até ele chegar, e se faltar rede fica a pose de quem chamou. */
export default function Rig(props) {
  const [LumiVivo, setLumiVivo] = useState(null);
  useEffect(() => {
    let montado = true;
    import("./LumiVivo.jsx").then(m => { if (montado) setLumiVivo(() => m.default); }, () => { /* sem rede: fica a pose */ });
    return () => { montado = false; };
  }, []);
  return LumiVivo && <LumiVivo {...props}/>;
}
