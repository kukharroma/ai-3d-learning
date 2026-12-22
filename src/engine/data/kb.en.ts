import type { KbDoc } from '../kb.ts';

export const DOCS_EN: KbDoc[] = [
  { id: 'pg-pool', title: 'Runbook: PostgreSQL pool exhausted', tags: ['database', 'incident'], text:
    'If a service logs “Connection is not available”, the HikariCP pool is exhausted. Check the number of active connections and long transactions in PostgreSQL. The most common cause is a slow query without an index that holds a connection. Terminate the stuck transaction and add an index. Increase the pool only after analysis: the database has its own connection limit.' },
  { id: 'kafka-lag', title: 'Runbook: consumer lag is growing', tags: ['messaging', 'incident'], text:
    'Consumer lag means that events arrive in a topic faster than they are processed. First check whether the consumer keeps failing on one message. The number of active consumers in a group cannot exceed the number of partitions. If processing is slow, increase the number of partitions and consumers or move the heavy work to a separate queue.' },
  { id: 'k8s-deploy', title: 'How to deploy a service to Kubernetes', tags: ['infra'], text:
    'The CI/CD pipeline starts a release after a merge into the main branch. A canary pod with a small share of traffic gets the new version first. If the metrics stay normal for ten minutes, the deployment continues to the whole cluster. To roll back a release, run helm rollback with the number of the previous version. The readiness probe keeps traffic away from a pod until the service is ready.' },
  { id: 'auth', title: 'Authentication and tokens', tags: ['security'], text:
    'After login a user receives a JWT access token for 15 minutes and a refresh token for 30 days. If the access token has expired, the API returns 401 and the client renews the session with the refresh token. We store passwords only as a bcrypt hash. Access rights are described by roles in the token. The signing key is changed every quarter.' },
  { id: 'refund', title: 'Refund policy', tags: ['payments'], text:
    'A buyer can return a product within 14 days of receiving it. We refund the money to the same card that paid for the purchase. The bank credits the money in three to five working days. A refund requires a receipt or an order number. If a payment went through twice, we cancel the second one automatically.' },
  { id: 'vacation', title: 'Vacation and sick leave', tags: ['hr'], text:
    'Every employee has 24 days of paid vacation per year. Send a vacation request to your manager at least two weeks in advance. If you fall ill, tell your manager in the morning and take sick leave. Unused vacation days move to the next year, but no more than ten.' },
  { id: 'delivery', title: 'Order delivery', tags: ['orders'], text:
    'We deliver orders from the warehouse in Kyiv the next day and to other cities in two or three days. The courier calls the buyer an hour before arrival. A parcel can be tracked by its number in the app. Delivery is free for purchases over 1500 hryvnias. The post office keeps a parcel for seven days.' },
  { id: 'rate-limit', title: 'REST API request limits', tags: ['network'], text:
    'Each API client can send 100 requests per minute. When the limit is exceeded, the gateway returns HTTP 429 with a Retry-After header. Retry with an exponential pause. Use the batch endpoint for bulk operations. A higher quota can be requested from the platform team.' },
  { id: 'redis', title: 'Caching data in Redis', tags: ['cache'], text:
    'We cache the product catalogue in Redis with a time to live of ten minutes. When a price changes, the service sends an event that invalidates the key. If users see stale data, check the TTL and the event handler. Do not cache personal data without encryption. When memory runs out, Redis evicts the oldest keys.' },
  { id: 'java-style', title: 'Java code standards', tags: ['java'], text:
    'We write services in Java with Spring Boot. A controller only accepts the request, business logic lives in the service, data access in the repository. Every public service method has a unit test in JUnit. We run integration tests with Testcontainers. Changes are merged only after a code review.' },
  { id: 'assistant', title: 'AI assistant for customer support', tags: ['ai'], text:
    'The assistant answers buyers with a language model and this knowledge base. Before answering, it searches documents by embeddings. If there is no relevant chunk, the assistant hands the conversation over to a human. The model is not allowed to promise compensation by itself. We check answer quality every week on a control dataset.' },
  { id: 'office', title: 'Life in the office', tags: ['food', 'hr'], text:
    'The coffee machine and tea are in the kitchen on the third floor. Lunches are brought to the canteen at one o’clock. On Friday you can come with a dog or a cat. Parking for cars and bicycles is behind the building. You can work remotely up to three days a week.' },
];
