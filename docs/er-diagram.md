# ER-діаграма

Побудована за `prisma/schema.prisma`. Назви полів — як у моделях Prisma.
Ролі — це enum `Role` (`admin`, `user`) у полі `User.role`, окремої таблиці немає.

```mermaid
erDiagram
    User {
        uuid id PK
        string email UK
        string name "optional"
        string password_hash
        Role role "admin | user"
        datetime created_at
    }
    Company {
        uuid id PK
        string name
        string industry "optional"
        string website "optional"
        CompanyStatus status "lead | client | partner | paused | lost"
        string legalName "optional"
        string registrationCode "optional"
        string size "optional"
        string address "optional"
        string phone "optional"
        string email "optional"
        string source "optional"
        string note "optional"
        json custom "значення кастомних колонок"
        uuid createdById FK "optional"
        uuid responsibleUserId FK "optional"
        datetime createdAt
        datetime updatedAt
    }
    Contact {
        uuid id PK
        uuid companyId FK
        string full_name
        string firstName "optional"
        string lastName "optional"
        string position "optional"
        string email UK "optional"
        string phone "optional"
        json custom
        uuid createdById FK "optional"
        uuid responsibleUserId FK "optional"
        datetime createdAt
        datetime updatedAt
    }
    CustomColumnDefinition {
        uuid id PK
        CustomColumnEntity entity "company"
        string name "унікальна без урахування регістру"
        CustomColumnType type "text | number | date | status"
        json options "optional, лише status"
        int position
        uuid createdById FK "optional"
        datetime createdAt
    }

    Communication {
        uuid id PK
        CommunicationType type "call | email | meeting | note"
        string text
        datetime occurredAt
        uuid companyId FK
        uuid contactId FK "optional"
        uuid authorId FK
        datetime createdAt
        datetime updatedAt
    }
    Task {
        uuid id PK
        string title
        string description "optional"
        TaskStatus status "todo | in_progress | done"
        date dueDate "optional"
        uuid companyId FK
        uuid responsibleUserId FK
        uuid createdById FK
        datetime createdAt
        datetime updatedAt
    }

    Company ||--o{ Communication : "історія"
    Contact |o--o{ Communication : "учасник"
    User ||--o{ Communication : "автор"
    Company ||--o{ Task : "має"
    User ||--o{ Task : "відповідальний"
    User ||--o{ Task : "створив"
    User |o--o{ Company : "створив"
    User |o--o{ Company : "відповідальний"
    User |o--o{ Contact : "створив"
    User |o--o{ Contact : "відповідальний"
    User |o--o{ CustomColumnDefinition : "створив"
    Company ||--o{ Contact : "має"
    Company }o..o{ CustomColumnDefinition : "custom[id колонки]"
```

Пунктирний звʼязок логічний: зовнішнього ключа немає, ключі JSON у `Company.custom`
дорівнюють `CustomColumnDefinition.id`. Деталі — у [custom-columns.md](custom-columns.md).

Видалення:

- компанію з контактами видалити не можна (`RESTRICT`);
- разом з компанією видаляються її комунікації та завдання (`CASCADE`);
- якщо видалити контакт, його комунікації лишаються в історії компанії з `contactId = NULL`;
- користувача, на якого посилаються компанії, контакти, комунікації чи завдання,
  видалити не можна (`RESTRICT`); автор колонки стає `NULL`.

Контакт комунікації має належати тій самій компанії — це перевіряє API, а не база. Якщо контакт
пізніше перевести в іншу компанію, старі записи лишаються в історії попередньої.
