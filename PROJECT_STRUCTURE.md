# Структура проекта

## Общая структура

```
pdp/
├── app/                          # Основное приложение
│   ├── src/                      # Исходный код TypeScript
│   │   ├── core/                 # Ядро системы
│   │   │   ├── interfaces/       # Интерфейсы и типы
│   │   │   │   ├── IJobData.ts           # Типы данных задач
│   │   │   │   ├── IJobProcessor.ts      # Интерфейс процессора
│   │   │   │   ├── IQueueManager.ts      # Интерфейс менеджера
│   │   │   │   └── index.ts              # Экспорты
│   │   │   ├── BaseJobProcessor.ts       # Базовый класс процессора
│   │   │   └── QueueManager.ts           # Менеджер очередей BullMQ
│   │   │
│   │   ├── processors/           # Обработчики задач
│   │   │   ├── EmailProcessor.ts         # Email отправка
│   │   │   ├── SMSProcessor.ts           # SMS отправка
│   │   │   ├── PushProcessor.ts          # Push уведомления
│   │   │   └── index.ts                  # Экспорты
│   │   │
│   │   ├── api/                  # REST API слой
│   │   │   ├── controllers/
│   │   │   │   └── JobController.ts      # Контроллер задач
│   │   │   └── routes/
│   │   │       └── index.ts              # Роуты Express
│   │   │
│   │   ├── config/               # Конфигурация
│   │   │   ├── index.ts                  # Настройки приложения
│   │   │   └── logger.ts                 # Winston логгер
│   │   │
│   │   ├── services/             # Бизнес-логика (зарезервировано)
│   │   │
│   │   └── index.ts              # Entry point приложения
│   │
│   ├── logs/                     # Логи (генерируются автоматически)
│   │   ├── combined.log
│   │   └── error.log
│   │
│   ├── dist/                     # Собранный JavaScript (после npm run build)
│   │
│   ├── .env                      # Переменные окружения
│   ├── .dockerignore             # Исключения для Docker
│   ├── Dockerfile                # Docker образ приложения
│   ├── package.json              # NPM зависимости
│   ├── tsconfig.json             # TypeScript конфигурация
│   ├── .eslintrc.json            # ESLint правила
│   └── examples.http             # Примеры API запросов
│
├── docker-compose.yml            # Оркестрация Docker
├── .env.example                  # Пример переменных окружения
├── .gitignore                    # Git исключения
├── Makefile                      # Команды для управления проектом
├── README.md                     # Основная документация
├── QUICKSTART.md                 # Быстрый старт
├── BULLMQ_GUIDE.md               # Гайд по BullMQ
└── PROJECT_STRUCTURE.md          # Этот файл
```

---

## Описание ключевых файлов

### Core (Ядро)

#### [app/src/core/interfaces/IJobData.ts](app/src/core/interfaces/IJobData.ts)

**Назначение**: Определение типов данных для всех видов задач.

**Ключевые экспорты**:
- `JobType` - enum типов (EMAIL, SMS, PUSH, WEBHOOK)
- `IJobData` - базовый интерфейс задачи
- `EmailJobData` - данные для email
- `SMSJobData` - данные для SMS
- `PushJobData` - данные для push
- `AnyJobData` - union type всех типов

**Принципы**:
- Interface Segregation (SOLID)
- Type Safety

---

#### [app/src/core/interfaces/IJobProcessor.ts](app/src/core/interfaces/IJobProcessor.ts)

**Назначение**: Интерфейс для всех процессоров задач.

**Методы**:
- `process(job)` - обработка задачи
- `validate(data)` - валидация данных
- `getName()` - получить имя процессора

**Принципы**:
- Interface Segregation (SOLID)
- Dependency Inversion (SOLID)

---

#### [app/src/core/interfaces/IQueueManager.ts](app/src/core/interfaces/IQueueManager.ts)

**Назначение**: Интерфейс для управления очередями.

**Методы**:
- `scheduleJob()` - планирование задачи
- `getJobReport()` - отчет о задаче
- `updateJob()` - обновление задачи
- `pauseAll()` / `resumeAll()` - управление очередями
- `shutdown()` - graceful shutdown
- `healthCheck()` - проверка здоровья

---

#### [app/src/core/BaseJobProcessor.ts](app/src/core/BaseJobProcessor.ts)

**Назначение**: Базовый абстрактный класс для всех процессоров.

**Паттерн**: Template Method

**Жизненный цикл обработки**:
1. `validate()` - валидация данных
2. `beforeProcess()` - хук перед обработкой
3. `execute()` - основная логика (абстрактный)
4. `afterProcess()` - хук после обработки
5. `onError()` - обработка ошибок

**Принципы**:
- Template Method Pattern
- Open/Closed (SOLID)
- Don't Repeat Yourself (DRY)

---

#### [app/src/core/QueueManager.ts](app/src/core/QueueManager.ts)

**Назначение**: Центральный менеджер для управления всеми очередями BullMQ.

**Ключевые фичи**:
- ✅ Создание Queue и Worker для каждого типа задачи
- ✅ Регистрация процессоров (Dependency Injection)
- ✅ События BullMQ (waiting, active, completed, failed)
- ✅ Graceful shutdown
- ✅ Pause/Resume
- ✅ Health check
- ✅ Rate limiting
- ✅ Concurrency control

**Принципы**:
- Single Responsibility (SOLID)
- Dependency Injection
- Observer Pattern (события)

---

### Processors (Процессоры)

#### [app/src/processors/EmailProcessor.ts](app/src/processors/EmailProcessor.ts)

**Назначение**: Обработка Email задач.

**Функционал**:
- Валидация email адресов
- Симуляция SMTP отправки (можно заменить на nodemailer)
- Поддержка вложений, CC, BCC
- Логирование

**Наследуется от**: `BaseJobProcessor<EmailJobData>`

---

#### [app/src/processors/SMSProcessor.ts](app/src/processors/SMSProcessor.ts)

**Назначение**: Обработка SMS задач.

**Функционал**:
- Валидация номеров телефонов
- Симуляция отправки (можно заменить на Twilio/AWS SNS)
- Проверка длины сообщения
- Логирование

---

#### [app/src/processors/PushProcessor.ts](app/src/processors/PushProcessor.ts)

**Назначение**: Обработка Push уведомлений.

**Функционал**:
- Валидация device tokens
- Симуляция отправки (можно заменить на Firebase Admin SDK)
- Поддержка multiple tokens
- Логирование

---

### API Layer (API слой)

#### [app/src/api/controllers/JobController.ts](app/src/api/controllers/JobController.ts)

**Назначение**: REST API контроллер для работы с задачами.

**Endpoints**:
- `scheduleJob` - POST /jobs/schedule
- `getJobReport` - GET /jobs/:id/report
- `updateJob` - PATCH /jobs/:id
- `deleteJob` - DELETE /jobs/:id
- `pauseAll` - POST /jobs/pause
- `resumeAll` - POST /jobs/resume
- `getStats` - GET /jobs/stats
- `healthCheck` - GET /health

**Валидация**: Zod schemas

**Принципы**:
- Single Responsibility (SOLID)
- Input Validation
- Error Handling

---

#### [app/src/api/routes/index.ts](app/src/api/routes/index.ts)

**Назначение**: Определение Express роутов.

**Функционал**:
- Маппинг URL → Controller методы
- Dependency Injection (передача QueueManager)

---

### Configuration (Конфигурация)

#### [app/src/config/index.ts](app/src/config/index.ts)

**Назначение**: Центральная конфигурация приложения.

**Источник**: Переменные окружения из `.env`

**Секции**:
- `app` - настройки приложения (порт, имя)
- `redis` - подключение к Redis
- `queue` - настройки очередей (concurrency, rate limit)
- `email` - SMTP настройки
- `sms` - SMS провайдер
- `push` - Push провайдер
- `logging` - уровень логирования

---

#### [app/src/config/logger.ts](app/src/config/logger.ts)

**Назначение**: Winston логгер.

**Транспорты**:
- Console (цветной вывод)
- File: `logs/combined.log` (все логи)
- File: `logs/error.log` (только ошибки)

**Формат**: JSON + timestamp

---

### Entry Point

#### [app/src/index.ts](app/src/index.ts)

**Назначение**: Главный файл приложения.

**Функционал**:
1. Валидация конфигурации
2. Создание Express app
3. Регистрация процессоров
4. Настройка middlewares
5. Настройка роутов
6. Запуск HTTP сервера
7. Graceful shutdown handlers

**Принципы**:
- Separation of Concerns
- Fail Fast

---

## Docker Configuration

### [docker-compose.yml](docker-compose.yml)

**Сервисы**:
- `redis` - Redis 7 (хранилище BullMQ)
- `app` - Node.js приложение

**Volumes**:
- `redis_data` - персистентность данных Redis
- `./app` → `/usr/src/app` - hot reload для dev

**Networks**:
- `pdp-network` - внутренняя сеть

---

### [app/Dockerfile](app/Dockerfile)

**Стадии**:
1. `FROM node:20-alpine` - базовый образ
2. `npm ci` - установка зависимостей
3. `npm run build` - сборка TypeScript
4. `CMD npm start` - запуск production

---

## Environment Variables

### [app/.env](app/.env)

**Категории**:

**Docker**:
- `NODE_ENV` - окружение (development/production)
- `APP_PORT` - порт HTTP сервера

**Redis**:
- `REDIS_HOST` - хост Redis
- `REDIS_PORT` - порт Redis
- `REDIS_DB` - номер БД

**Queue**:
- `QUEUE_CONCURRENCY` - параллелизм
- `QUEUE_RATE_LIMIT_MAX` - макс. задач
- `QUEUE_RATE_LIMIT_DURATION` - период rate limit

**Провайдеры**:
- `EMAIL_SMTP_*` - SMTP настройки
- `SMS_API_*` - SMS API ключи
- `PUSH_API_KEY` - Push API ключ

---

## Package Dependencies

### Production

- **bullmq** - Очереди задач
- **ioredis** - Redis клиент
- **express** - HTTP сервер
- **winston** - Логирование
- **zod** - Валидация данных
- **dotenv** - Переменные окружения

### Development

- **typescript** - Типизация
- **ts-node-dev** - Dev сервер с hot reload
- **@types/*** - TypeScript типы
- **eslint** - Линтер

---

## Расширение системы

### Добавление нового типа задачи

1. **Добавить тип** в `IJobData.ts`:
```typescript
export enum JobType {
  WEBHOOK = 'webhook'
}

export interface WebhookJobData extends IJobData {
  type: JobType.WEBHOOK;
  url: string;
  method: string;
}
```

2. **Создать процессор** `WebhookProcessor.ts`:
```typescript
export class WebhookProcessor extends BaseJobProcessor<WebhookJobData> {
  // Реализация
}
```

3. **Зарегистрировать** в `index.ts`:
```typescript
queueManager.registerProcessor(JobType.WEBHOOK, new WebhookProcessor());
```

4. **Обновить валидацию** в `JobController.ts`

---

### Добавление нового API endpoint

1. **Добавить метод** в `JobController.ts`
2. **Добавить роут** в `routes/index.ts`
3. **Обновить** README.md

---

## Паттерны проектирования

| Паттерн | Где используется | Файл |
|---------|------------------|------|
| **Strategy** | Разные процессоры | `processors/` |
| **Template Method** | Базовый процессор | `BaseJobProcessor.ts` |
| **Dependency Injection** | QueueManager | `QueueManager.ts`, `index.ts` |
| **Observer** | События BullMQ | `QueueManager.ts` |
| **Singleton** | QueueManager | `index.ts` |
| **Factory** | Создание очередей | `QueueManager.ts` |

---

## SOLID принципы

| Принцип | Применение |
|---------|-----------|
| **S**ingle Responsibility | Каждый класс одна задача |
| **O**pen/Closed | Можно добавлять процессоры без изменения кода |
| **L**iskov Substitution | Все процессоры взаимозаменяемы |
| **I**nterface Segregation | Минимальные интерфейсы |
| **D**ependency Inversion | Зависимость от интерфейсов, не реализаций |

---

## Тестирование

### Файлы для тестов (TODO)

```
app/
├── src/
│   └── __tests__/
│       ├── unit/
│       │   ├── EmailProcessor.test.ts
│       │   ├── SMSProcessor.test.ts
│       │   └── QueueManager.test.ts
│       └── integration/
│           └── api.test.ts
```

### Запуск тестов

```bash
npm test
```

---

## Мониторинг и логи

### Структура логов

```json
{
  "timestamp": "2025-01-26 10:30:45",
  "level": "info",
  "message": "Job completed: 123",
  "service": "EmailProcessor",
  "jobId": "123",
  "duration": 1234
}
```

### Уровни логирования

- `debug` - детальная информация
- `info` - общая информация
- `warn` - предупреждения
- `error` - ошибки

---

Это живой документ, который обновляется по мере развития проекта.
