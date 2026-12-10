# ⚡ LevelUp: competição de treinos entre amigos

Cada treino vira XP. Você sobe de nível, ganha títulos e medalhas, vira "Rei" de exercícios e disputa o
ranking com o grupo. Usa o mesmo login (Firebase) do app pessoal **Saúde & Treino**, que publica os treinos
na Arena automaticamente.

## Pontuação (XP)

| Critério | XP |
|---|---|
| Treino registrado | +30 |
| Tempo de treino | +1 por minuto (até 180 min) |
| Calorias (do relógio ou estimadas pelo peso) | +1 a cada 10 kcal |
| Carga (soma de reps × kg de cada série) | +1 a cada 250 kg (máx. 150) |
| Repetições | +1 a cada 10 reps (máx. 100) |
| **Sequência** (dias seguidos treinando; faltou, zera) | +2% por dia, até +60% |
| 3º treino ou mais no mesmo dia | vale 50% |

- **Regras extras** (ex.: leitura): qualquer membro propõe; vale com aprovação de todos. Um "não" barra; quem não
  vota em 3 dias conta como "sim". Valem a partir do dia da aprovação, têm teto diário de XP e não contam para a sequência.
- **Rei do exercício**: maior carga estimada para 1 repetição (Epley: carga × (1 + reps/30)), entre quem tem
  pelo menos 5 treinos com aquele exercício.
- **Medalhas**: constância, sequência (Rato de Academia = 30 dias), ficha (Semana Perfeita, Hora Extra),
  calorias, tempo, carga, volume, reps, horários, campeão da semana, coroas e as de zoeira
  (Só Sabe Descansar, De Férias, Rei do Descanso).

Todas as regras ficam em [`src/game.ts`](src/game.ts).

## Dados e segurança

- `usuarios/{uid}/…`: privado, só o dono (app Saúde & Treino e peso corporal do LevelUp).
- `grupos/{código}/…`: a Arena. Só membros leem; cada um só cria, muda ou apaga o que é seu.
- Regras em [`firestore.rules`](firestore.rules). Cole no console do Firebase (Firestore → Regras → Publicar).

## Desenvolvimento

```bash
npm install
npm run dev                    # usa o Firebase de verdade
VITE_LOCAL=1 npm run dev       # modo local (localStorage), sem Firebase
VITE_EMULATOR=1 npm run dev    # Firebase Emulator (auth 9099, firestore 8085)
```

## Publicar (Netlify)

O `netlify.toml` já define build (`npm run build`) e pasta (`dist`). Depois de publicar, adicione o endereço do site
em Firebase → Authentication → Configurações → Domínios autorizados.
