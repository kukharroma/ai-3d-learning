import type { SemanticData } from '../semantics.ts';

export const SEMANTICS_EN: SemanticData = {
  clusters: {
    animals: { name: 'Animals', rows: `
      cat/cats, kitten/kittens, dog/dogs, puppy/puppies, hamster, paw/tail/whiskers
      wolf/wolves, fox/foxes, bear/bears, tiger/lion/lions, hare/rabbit, hedgehog
      cow/cows, horse/horses, pig, chicken/chickens, sheep, bird/birds` },
    food: { name: 'Food', rows: `
      coffee/coffee machine, tea, cappuccino/latte, milk, juice
      apple/apples, pear/pears, banana/bananas, strawberry, cherry/cherries
      borscht, bread, dumplings, cheese, soup/soups, lunch/lunches/food/canteen/kitchen` },
    weather: { name: 'Weather', rows: `
      rain/rainy, downpour, thunderstorm/storm, hail, umbrella
      snow, frost, blizzard, ice, winter
      sun/sunny, heat/hot, summer, cloud/clouds/sky, wind/windy` },
    transport: { name: 'Transport', rows: `
      car/cars/vehicle, bus/buses, truck, parking/car park/parking space, garage
      train/trains, metro/subway, tram, station
      plane/airplane, airport, helicopter, flight, ship/boat` },
    emotions: { name: 'Emotions', rows: `
      joy/joyful, happiness/happy, laughter, delight, love
      sadness/sad, sorrow, tears, longing, loneliness
      anger/angry, rage, irritation, fury` },
    database: { name: 'Databases', rows: `
      database/databases/DB, PostgreSQL/Postgres, MySQL, Oracle, SQL
      table/tables, index/indexes, SQL query/slow query, transaction/transactions, schema/migration
      connection/connections/connect, pool/HikariCP, connection pool, replica/replication` },
    cache: { name: 'Caching', rows: `
      cache/cached/caching, Redis, TTL/time to live, invalidation/invalidate, memory
      stale data/outdated data, cache warming, cache miss, eviction/evict` },
    messaging: { name: 'Messages and events', rows: `
      Kafka, topic/topics, partition/partitions, consumer/consumers, producer
      lag/consumer lag/processing delay, offset, queue/queues, event/events, message/broker, RabbitMQ` },
    infra: { name: 'Infrastructure', rows: `
      Kubernetes/k8s, pod/pods, Docker, container/containers, cluster/helm
      deploy/deployment/deploying, release/releases, rollback/roll back, canary, version/versions
      readiness/liveness/probe, CI/CD, pipeline, replicas/scaling/autoscaling` },
    security: { name: 'Security', rows: `
      JWT, access token, refresh token, authentication, OAuth
      login/log in/sign in, password/passwords, session, access rights/roles, two-factor
      encryption, signature/signing, key/secret, vulnerability/attack` },
    network: { name: 'API and network', rows: `
      REST/REST API, HTTP, endpoint/endpoints, gRPC, API client
      limit/limits/rate limit, 429/too many requests, quota, throttling
      timeout, retry/retries, gateway, network` },
    java: { name: 'Java', rows: `
      Java, JVM, Spring/Spring Boot, Hibernate/JPA, Maven/Gradle
      class/classes, method/methods, interface, service/controller/repository, annotation/bean
      unit test/tests/testing, JUnit, code/code review, refactoring` },
    incident: { name: 'Incidents', rows: `
      incident/incidents, error/errors/failure, outage/crash/crashed, alert/notification, unavailable
      metric/metrics/monitoring, dashboard/Grafana, log/logs, tracing, runbook/on-call` },
    ai: { name: 'Artificial intelligence', rows: `
      artificial intelligence/AI, neural network, language model/LLM, chatbot/assistant, agent
      embedding/embeddings, vector/vectors, vector search, transformer, prompt
      model training, gradient, dataset, GPU/graphics card` },
    payments: { name: 'Payments and refunds', rows: `
      refund/money back/reimbursement, money/funds, card/bank card, receipt
      payment/payments/pay/paid, invoice, price/cost, discount/promo code, currency/hryvnia` },
    orders: { name: 'Orders and delivery', rows: `
      delivery/deliver/shipping, courier, parcel/package, post office/pickup point, tracking/track
      order/orders, product/goods/purchase, warehouse, shopping cart, buyer/customer` },
    hr: { name: 'HR and vacation', rows: `
      vacation/holiday/leave, sick leave/sick/ill, day off/weekend, rest, birthday
      salary/wages/payroll, bonus, manager/boss, employee/employees/team, interview/hiring
      office, remotely/remote work, working day/work schedule` },
  },
  queries: [
    ['the service cannot connect to the database', 'database incident'], ['connection is not available, request timed out', 'database incident'],
    ['the pool has run out of connections', 'database'], ['the database does not respond', 'database incident'], ['slow queries in the database', 'database'],
    ['messages are processed with a delay', 'messaging incident'], ['the consumer cannot keep up with the topic', 'messaging'], ['the queue is growing', 'messaging incident'], ['how many partitions do we need', 'messaging'],
    ['how to roll out a new version', 'infra'], ['how to roll back a release', 'infra'], ['the pod does not start', 'infra incident'], ['the deployment is broken', 'infra incident'], ['increase the number of service replicas', 'infra'],
    ['a user cannot log in', 'security'], ['the token has expired', 'security'], ['where to store a password', 'security'], ['how to change the password', 'security'], ['error 401', 'security network'],
    ['the API returns 429', 'network'], ['the client sends too many requests', 'network'], ['how many requests per minute are allowed', 'network'], ['the service responds with a timeout', 'network incident'],
    ['users see stale data', 'cache'], ['how to clear the cache', 'cache'], ['what is the time to live of a key', 'cache'], ['data is not updated after a change', 'cache'],
    ['how do I get my money back', 'payments'], ['the customer wants a refund', 'payments'], ['when will the money reach my card', 'payments'], ['the payment failed', 'payments'],
    ['where is my parcel', 'orders'], ['how long does an order take to arrive', 'orders'], ['the courier did not come', 'orders'], ['free delivery from what amount', 'orders payments'],
    ['I want a vacation', 'hr'], ['how many days of rest per year', 'hr'], ['I am ill, what should I do', 'hr'], ['can I work from home', 'hr'], ['when is the salary paid', 'hr'],
    ['where to drink coffee in the office', 'food hr'], ['where can I eat', 'food'], ['what is for lunch', 'food'], ['can I come with a dog', 'animals hr'], ['pets at home', 'animals'], ['where do I park my car', 'transport'],
    ['how to write a test for a controller', 'java'], ['which layer is responsible for business logic', 'java'], ['java code style', 'java'], ['how does the chatbot answer', 'ai'], ['the assistant makes up an answer', 'ai'], ['how does the model search documents', 'ai'],
    // Сторонні теми: разом вони утворюють окрему ділянку простору, далеку від бази знань
    ['who won the football match', 'other'], ['best songs of the decade', 'other'], ['movies to watch tonight', 'other'], ['song of the year', 'other'], ['what is 2 plus 2', 'other'], ['how to play the piano', 'other'], ['history of ancient Rome', 'other'],
    ['who wrote this novel', 'other'], ['when was the poet born', 'other'], ['what is the capital of Spain', 'other'], ['how many planets are there', 'other'], ['why is the sky blue', 'other'],
    ['laws of physics', 'other'], ['chemistry homework', 'other'], ['solve this equation', 'other'], ['how to knit a sweater', 'other'], ['recipe for a chocolate cake', 'other food'],
    ['a poem about spring', 'other'], ['how do whales sleep', 'other animals'], ['world chess champion', 'other'], ['famous painters of the century', 'other'], ['who invented the telephone', 'other'],
    ['what is the weather tomorrow', 'weather'], ['will it rain', 'weather'], ['I feel sad', 'emotions'], ['he is very angry', 'emotions'],
  ],
  evalQueries: [
    { text: 'Why did the service lose its connection to postgres?', doc: 'pg-pool' },
    { text: 'kafka consumers are falling behind', doc: 'kafka-lag' },
    { text: 'How do I deploy a release to kubernetes?', doc: 'k8s-deploy' },
    { text: 'user is unable to sign in', doc: 'auth' },
    { text: 'A buyer asks to refund the money for a product', doc: 'refund' },
    { text: 'How many vacation days do I have?', doc: 'vacation' },
    { text: 'when will the courier bring the parcel', doc: 'delivery' },
    { text: 'limit on the number of API requests', doc: 'rate-limit' },
    { text: 'redis holds old data', doc: 'redis' },
    { text: 'Where can I drink coffee?', doc: 'office' },
    { text: 'writing unit tests in java', doc: 'java-style' },
    { text: 'assistant with a language model', doc: 'assistant' },
  ],
};
