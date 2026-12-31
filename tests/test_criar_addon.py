import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

import criar_addon


class ValidacaoSpecTestes(unittest.TestCase):
    def test_spec_exemplo_e_valido(self):
        spec = __import__("json").loads(
            (Path(__file__).resolve().parents[1] / "exemplos" / "spec_exemplo.json").read_text(encoding="utf-8")
        )
        contagens = criar_addon.validar_spec(spec)
        self.assertEqual(contagens, (4, 5, 1))

    def test_rejeita_namespace_invalido(self):
        with self.assertRaises(SystemExit):
            criar_addon.validar_spec({
                "namespace": "Nome-Invalido",
                "nome_addon": "Teste",
            })

    def test_rejeita_id_duplicado(self):
        with self.assertRaises(SystemExit):
            criar_addon.validar_spec({
                "namespace": "teste",
                "nome_addon": "Teste",
                "blocos": [
                    {"id": "minerio", "nome_pt": "Minério", "pixels": ["." * 16 for _ in range(16)], "cores": {}},
                    {"id": "minerio", "nome_pt": "Minério 2", "pixels": ["." * 16 for _ in range(16)], "cores": {}},
                ],
            })

    def test_rejeita_modelo_de_item_desconhecido(self):
        with self.assertRaises(SystemExit):
            criar_addon.validar_spec({
                "namespace": "teste",
                "nome_addon": "Teste",
                "itens": [{"id": "arma", "nome_pt": "Arma", "modelo": "bazuca"}],
            })


if __name__ == "__main__":
    unittest.main()
