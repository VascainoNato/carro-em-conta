import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { FormularioCodigo } from "@/components/formularios/FormularioCodigo";

const nada = () => {};
function Exemplo() {
  const [codigo, setCodigo] = useState("");
  return <FormularioCodigo codigo={codigo} escrever={(t) => setCodigo(t.replace(/\D/g, ""))} erro={null} aviso={null} falhas={0} faltam={42} pausa={0} aConfirmar={false} aReenviar={false} botao="Iniciar sessão" confirmar={nada} reenviar={nada} />;
}
test("um só campo recebe o código escrito, colado ou sugerido pelo telemóvel", () => {
  render(<Exemplo />);
  const campo = screen.getByLabelText("Código de confirmação de 6 dígitos");
  expect(campo).toHaveFocus();
  expect(campo).toHaveAttribute("autocomplete", "one-time-code");
  fireEvent.change(campo, { target: { value: "123 456" } });
  expect(campo).toHaveValue("123456");
  fireEvent.change(campo, { target: { value: "12345" } });
  expect(campo).toHaveValue("12345");
  expect(screen.getByRole("button", { name: "Pedir novo código daqui a 42 s" })).toBeDisabled();
});
