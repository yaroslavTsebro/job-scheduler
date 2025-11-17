# BullMQ - Полный гайд с теорией и практикой

## Что такое BullMQ?

**BullMQ** - это библиотека для работы с очередями задач (job queues) в Node.js на основе Redis.

### Основные концепции:

```
Producer → Queue (Redis) → Worker → Job Processing
```

## 1. Queue (Очередь)

**Теория**: Очередь - это контейнер для задач. Producer добавляет задачи, Worker забирает и обрабатывает.

**Практика**:
```typescript
import { Queue } from 'bullmq';

const emailQueue = new Queue('emails', {
  connection: { host: 'localhost', port: 6379 }
});

// Добавление задачи
await emailQueue.add('send-welcome', {
  to: 'user@example.com',
  subject: 'Welcome!'
});
```

**Где в нашем проекте**: [QueueManager.ts:75](app/src/core/QueueManager.ts#L75)

---

## 2. Worker (Воркер)

**Теория**: Worker - это процесс, который забирает задачи из очереди и выполняет их. Один воркер может обрабатывать много задач параллельно.

**Практика**:
```typescript
import { Worker } from 'bullmq';

const worker = new Worker('emails', async (job) => {
  // Обработка задачи
  console.log('Processing job:', job.id);
  await sendEmail(job.data);
}, {
  connection: { host: 'localhost', port: 6379 },
  concurrency: 5 // Обрабатывать 5 задач одновременно
});
```

**Где в нашем проекте**: [QueueManager.ts:98](app/src/core/QueueManager.ts#L98)

---

## 3. Job (Задача)

**Теория**: Job - это единица работы с данными, состоянием и метаданными.

**Жизненный цикл задачи**:
```
waiting → delayed → active → completed/failed
```

**Практика**:
```typescript
const job = await queue.add('task', { data: 'value' }, {
  priority: 10,        // Приоритет (1-10)
  delay: 5000,         // Задержка в мс
  attempts: 3,         // Количество попыток
  backoff: {
    type: 'exponential',
    delay: 2000
  }
});

// Получить состояние
const state = await job.getState(); // 'waiting', 'active', etc.
```

**Где в нашем проекте**: [IJobData.ts](app/src/core/interfaces/IJobData.ts)

---

## 4. Job States (Состояния задачи)

| Состояние | Описание | Пример |
|-----------|----------|--------|
| `waiting` | Ожидает обработки | Задача только что добавлена |
| `delayed` | Отложена на будущее | Задача с `delay: 5000` |
| `active` | Выполняется сейчас | Worker обрабатывает |
| `completed` | Успешно выполнена | Задача завершена без ошибок |
| `failed` | Выполнена с ошибкой | Все попытки исчерпаны |

---

## 5. Events (События)

**Теория**: BullMQ генерирует события на каждом этапе жизненного цикла задачи.

**Практика**:
```typescript
worker.on('completed', (job) => {
  console.log(`Job ${job.id} completed!`);
});

worker.on('failed', (job, err) => {
  console.error(`Job ${job.id} failed:`, err);
});

worker.on('progress', (job, progress) => {
  console.log(`Job ${job.id} progress: ${progress}%`);
});
```

**Где в нашем проекте**: [QueueManager.ts:130](app/src/core/QueueManager.ts#L130)

---

## 6. Concurrency (Параллелизм)

**Теория**: Количество задач, которые Worker обрабатывает одновременно.

```
concurrency: 1  → Последовательно (одна за другой)
concurrency: 5  → 5 задач параллельно
concurrency: 10 → 10 задач параллельно
```

**Практика**:
```typescript
const worker = new Worker('queue', processor, {
  concurrency: 5 // Обрабатывать 5 задач одновременно
});
```

**Настройка**: [.env](app/.env) → `QUEUE_CONCURRENCY=5`

---

## 7. Rate Limiting (Ограничение скорости)

**Теория**: Ограничивает количество задач, обрабатываемых за определенный период.

**Зачем?** Чтобы не перегрузить внешние API (SMTP, SMS провайдеры и т.д.)

**Практика**:
```typescript
const worker = new Worker('queue', processor, {
  limiter: {
    max: 10,        // Максимум 10 задач
    duration: 1000  // За 1 секунду (1000ms)
  }
});
// Итого: не более 10 задач/сек
```

**Настройка**: [.env](app/.env) → `QUEUE_RATE_LIMIT_MAX=10`

---

## 8. Priority (Приоритеты)

**Теория**: Задачи с высоким приоритетом обрабатываются первыми.

```
Priority 10 (высокий)   → VIP пользователи
Priority 5  (средний)   → Обычные задачи
Priority 1  (низкий)    → Фоновые задачи
```

**Практика**:
```typescript
// Высокий приоритет
await queue.add('urgent', data, { priority: 10 });

// Низкий приоритет
await queue.add('background', data, { priority: 1 });
```

**Где в нашем проекте**: [JobController.ts:169](app/src/api/controllers/JobController.ts#L169)

---

## 9. Delayed Jobs (Отложенные задачи)

**Теория**: Задачи, которые выполняются в определенное время или через определенную задержку.

**Практика**:
```typescript
// Через 5 секунд
await queue.add('task', data, {
  delay: 5000
});

// В конкретное время
const targetDate = new Date('2025-01-27T10:00:00Z');
await queue.add('task', data, {
  delay: targetDate.getTime() - Date.now()
});
```

**Где в нашем проекте**: [QueueManager.ts:175](app/src/core/QueueManager.ts#L175)

---

## 10. Retry Strategy (Стратегия повторов)

**Теория**: Автоматические повторы при ошибках с разными стратегиями задержки.

**Типы backoff**:
- `fixed` - фиксированная задержка (2s, 2s, 2s)
- `exponential` - экспоненциальная (2s, 4s, 8s, 16s)

**Практика**:
```typescript
await queue.add('task', data, {
  attempts: 3,
  backoff: {
    type: 'exponential',
    delay: 2000  // 2s, 4s, 8s
  }
});
```

**Где в нашем проекте**: [QueueManager.ts:82](app/src/core/QueueManager.ts#L82)

---

## 11. Job Progress (Прогресс выполнения)

**Теория**: Обновление прогресса задачи от 0 до 100%.

**Практика**:
```typescript
const worker = new Worker('queue', async (job) => {
  await job.updateProgress(0);
  // Шаг 1
  await doStep1();
  await job.updateProgress(33);

  // Шаг 2
  await doStep2();
  await job.updateProgress(66);

  // Шаг 3
  await doStep3();
  await job.updateProgress(100);
});
```

**Где в нашем проекте**: [BaseJobProcessor.ts:28](app/src/core/BaseJobProcessor.ts#L28)

---

## 12. Graceful Shutdown (Корректное завершение)

**Теория**: При остановке приложения нужно дождаться завершения активных задач.

**Практика**:
```typescript
async function shutdown() {
  console.log('Shutting down...');

  // 1. Остановить прием новых задач
  await queue.pause();

  // 2. Дождаться завершения активных
  await worker.close();

  console.log('Shutdown complete');
}

process.on('SIGTERM', shutdown);
```

**Где в нашем проекте**: [QueueManager.ts:250](app/src/core/QueueManager.ts#L250)

---

## 13. Pause/Resume (Приостановка/Возобновление)

**Теория**: Временная остановка обработки задач.

**Практика**:
```typescript
// Приостановить
await queue.pause();

// Возобновить
await queue.resume();

// Проверить состояние
const isPaused = await queue.isPaused();
```

**Где в нашем проекте**: [QueueManager.ts:225](app/src/core/QueueManager.ts#L225)

---

## 14. Job Update (Обновление задачи)

**Теория**: Изменение данных задачи до её выполнения.

**Можно обновить только**:
- `waiting` задачи
- `delayed` задачи

**Нельзя обновить**:
- `active` задачи (уже выполняются)
- `completed` задачи (уже выполнены)

**Практика**:
```typescript
const job = await queue.getJob(jobId);
const state = await job.getState();

if (state === 'waiting' || state === 'delayed') {
  await job.update({ newData: 'value' });
}
```

**Где в нашем проекте**: [QueueManager.ts:209](app/src/core/QueueManager.ts#L209)

---

## 15. QueueEvents (События очереди)

**Теория**: Отдельный класс для подписки на события (более эффективный, чем события Worker).

**Практика**:
```typescript
import { QueueEvents } from 'bullmq';

const queueEvents = new QueueEvents('emails');

queueEvents.on('waiting', ({ jobId }) => {
  console.log(`Job ${jobId} is waiting`);
});

queueEvents.on('completed', ({ jobId, returnvalue }) => {
  console.log(`Job ${jobId} completed with result:`, returnvalue);
});
```

**Где в нашем проекте**: [QueueManager.ts:114](app/src/core/QueueManager.ts#L114)

---

## Архитектурные паттерны в проекте

### 1. Strategy Pattern (Стратегия)

Разные процессоры для разных типов задач:

```typescript
interface IJobProcessor {
  process(job: Job): Promise<Result>;
}

class EmailProcessor implements IJobProcessor { ... }
class SMSProcessor implements IJobProcessor { ... }
class PushProcessor implements IJobProcessor { ... }
```

### 2. Template Method Pattern (Шаблонный метод)

`BaseJobProcessor` определяет структуру обработки:

```typescript
abstract class BaseJobProcessor {
  async process(job) {
    this.validate();      // Шаг 1
    this.beforeProcess(); // Шаг 2
    this.execute();       // Шаг 3 (реализуется в дочерних)
    this.afterProcess();  // Шаг 4
  }
}
```

### 3. Dependency Injection

```typescript
class QueueManager {
  registerProcessor(type: JobType, processor: IJobProcessor) {
    this.processors.set(type, processor);
  }
}
```

### 4. SOLID принципы

- **S**ingle Responsibility - каждый класс одна задача
- **O**pen/Closed - открыт для расширения (новые процессоры)
- **L**iskov Substitution - все процессоры взаимозаменяемы
- **I**nterface Segregation - минимальные интерфейсы
- **D**ependency Inversion - зависимость от абстракций

---

## Практические сценарии

### Сценарий 1: Email рассылка 1000 писем

```typescript
// Благодаря rate limiting, письма отправятся с ограничением
for (let i = 0; i < 1000; i++) {
  await queue.add('email', {
    to: `user${i}@example.com`,
    subject: 'Newsletter',
    body: 'Content'
  });
}
// BullMQ автоматически распределит: 10 писем/сек
```

### Сценарий 2: Отложенное напоминание

```typescript
// Напоминание ровно через 24 часа
const tomorrow = new Date();
tomorrow.setHours(tomorrow.getHours() + 24);

await queue.add('reminder', {
  to: 'user@example.com',
  message: 'Your reminder'
}, {
  delay: tomorrow.getTime() - Date.now()
});
```

### Сценарий 3: Критическое уведомление с повторами

```typescript
await queue.add('critical-sms', {
  to: '+1234567890',
  message: 'URGENT: Server down!'
}, {
  priority: 10,        // Наивысший приоритет
  attempts: 5,         // 5 попыток
  backoff: {
    type: 'exponential',
    delay: 1000        // 1s, 2s, 4s, 8s, 16s
  }
});
```

---

## Мониторинг и отладка

### 1. Логи

Все события логируются через Winston:

```
[QueueManager] Job scheduled: 123
[EmailProcessor] Processing job 123
[EmailProcessor] Job 123 completed in 1234ms
```

### 2. Статистика

```bash
curl http://localhost:3000/api/jobs/stats

{
  "email": {
    "waiting": 5,
    "active": 2,
    "completed": 150,
    "failed": 3,
    "delayed": 10
  }
}
```

### 3. Redis CLI

```bash
# Посмотреть все ключи BullMQ
redis-cli KEYS "bull:*"

# Посмотреть задачи в очереди
redis-cli LRANGE "bull:jobs:email:wait" 0 -1
```

---

## Производительность

### Оптимизации в BullMQ:

1. **Connection Reuse** - повторное использование Redis подключений
2. **Lua Scripts** - атомарные операции в Redis
3. **Batching** - группировка операций
4. **Lazy Loading** - загрузка данных по требованию

### Наши настройки:

```typescript
removeOnComplete: { count: 100 }  // Храним только последние 100
removeOnFail: { count: 50 }       // Храним только последние 50 ошибок
```

---

## Что дальше?

1. **Добавить новый тип задачи** (Webhook, Notification, etc.)
2. **Интегрировать реальные провайдеры** (Nodemailer, Twilio, Firebase)
3. **Добавить BullMQ Board** - веб-интерфейс для мониторинга
4. **Настроить Prometheus** - метрики для production
5. **Добавить тесты** - unit и integration тесты

---

## Полезные ссылки

- [BullMQ Docs](https://docs.bullmq.io/)
- [Redis Documentation](https://redis.io/documentation)
- [Node.js Best Practices](https://github.com/goldbergyoni/nodebestpractices)
