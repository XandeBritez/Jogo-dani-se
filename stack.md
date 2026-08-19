3. Stack Tecnológica Recomendada
Frontend / Client (PWA)
Framework: Next.js (React) com TypeScript para renderização híbrida, gerenciamento de rotas e otimização PWA.

Estilização & UI: Tailwind CSS para design responsivo orientado a mobile.

Animações: Framer Motion para animações de distribuição de baralho, descarte e rotação (flip) de cartas ocultas.

Realtime Client: Socket.IO-client para comunicação bidirecional com o servidor.

Backend / Server
Framework: NestJS (Node.js/TypeScript) pela arquitetura modular baseada em WebSockets e facilidade de manutenção.

WebSockets: Socket.IO (integrado nativamente ao NestJS via Gateways) para sincronização de estado das salas em tempo real com baixa latência.

Validação & DTOs: class-validator para validar eventos de palpites e descartes no servidor.

Banco de Dados & Infraestrutura
Cache & Estado das Salas: Redis para armazenar o estado das partidas ativas em memória, controle de sessões e gerenciamento de filas de eventos rápida.

Persistência de Dados: PostgreSQL para armazenar dados de usuários, partidas finalizadas, rankings e histórico.

Containerização: Docker Compose para orquestrar os serviços de backend, banco de dados e cache em ambiente de desenvolvimento e produção.



cartas:
pnpm add @poker-card/react
