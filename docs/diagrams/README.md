# Диаграммы ПГО

## Варианты использования

```mermaid
flowchart LR
    R([Житель]) --> C[Отметить проблему]
    C --> S{Есть совпадение?}
    S -->|Да| J[Присоединиться]
    S -->|Нет| N[Подать заявку]
    R --> V[Посмотреть результат]
    D([Диспетчер]) --> A[Назначить сотрудника]
    D --> B[Вернуть на доработку]
    W([Исполнитель]) --> P[Начать работу]
    W --> F[Приложить фото и отчёт]
    F --> V
    R --> L[Изменить профиль и открыть уведомления]
    V --> K[Оценить результат]
    R --> T[Оставить комментарий]
    D --> M[Проверить обсуждения и просрочки]
```

## Изменение статуса

```mermaid
stateDiagram-v2
    state "Новая" as New
    state "Назначена" as Assigned
    state "В работе" as Working
    state "Выполнена" as Done
    [*] --> New : Житель подал
    New --> Assigned : Диспетчер указал исполнителя и срок
    Assigned --> Working : Исполнитель приступил
    Working --> Done : Исполнитель приложил отчёт и фото
    Done --> Working : Диспетчер указал причину и новый срок
```

Присоединение создаёт связь с заявкой. Оно не переводит её в новый статус.

## Два сообщения об одной проблеме

```mermaid
sequenceDiagram
    actor A as Житель 1
    actor B as Житель 2
    participant P as ПГО
    actor D as Диспетчер
    actor W as Исполнитель
    A->>P: Создать заявку о заваленном переходе
    P-->>A: Номер заявки
    B->>P: Выбрать категорию и точку
    P-->>B: Похожие заявки в радиусе 150 м
    B->>P: Присоединиться по номеру
    D->>P: Назначить исполнителя и срок
    W->>P: Начать работу
    W->>P: Завершить с фото и комментарием
    A->>P: Открыть свои обращения
    P-->>A: Результат и история
    B->>P: Открыть свои обращения
    P-->>B: Тот же результат и история
```

## Сущности и связи

```mermaid
erDiagram
    users ||--o{ reports : "подаёт"
    users o|--o{ reports : "исполняет"
    users ||--o{ participations : "поддерживает"
    reports ||--o{ participations : "объединяет"
    reports ||--|{ events : "содержит"
    users ||--o{ events : "совершает"
    users ||--o{ feedback : "оставляет"
    reports ||--o{ feedback : "собирает"
    feedback {
        int report_id PK,FK
        int seq PK
        text actor FK
        text note
        int stars
        int cycle
        text created
    }
    users {
        text login PK
        text name
        text role
        text password_hash
    }
    reports {
        int id PK
        text author FK
        text category
        text title
        text address
        text description
        float lat
        float lng
        text status
        text worker FK
        text due
        text created
    }
    participations {
        int report_id PK,FK
        text resident PK,FK
        text joined
    }
    events {
        int report_id PK,FK
        int seq PK
        text actor FK
        text kind
        text note
        text photo
        text created
    }
```

## Компоненты

```mermaid
flowchart TD
    UI[React] --> M[Яндекс Карты, OpenLayers или схема]
    UI -->|HTTP и JSON| API[Express]
    API --> G[Поиск адреса при наличии REVERSE_URL]
    API --> S[Проверка сессии]
    S --> D[Правила обработки]
    D --> T[Транзакция]
    T --> PG[(PostgreSQL в Compose)]
    T --> SQL[(SQLite при локальном запуске)]
```

Один запуск использует одну базу. Обе реализации хранилища работают с одинаковой схемой.
