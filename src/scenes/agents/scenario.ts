import { tr } from '../../i18n/index.ts';
/** Сценарій агента: створення Task API на Spring Boot. Кроки записано наперед, код і журнал відповідають одне одному. */
export type PlanState = 'todo' | 'doing' | 'done';
export interface FileChange { path: string; content: string; edited?: boolean }
export interface Beat {
  title: string; text: string; term: string;
  /** Шлях даних вузлами графа */
  path: string[];
  payload: string;
  call?: { name: string; args: Record<string, unknown>; via?: 'mcp' };
  result?: string;
  files?: FileChange[];
  diff?: string;
  log?: string[];
  plan?: number;            // скільки пунктів плану виконано
  tokens: number;           // приблизний розмір контексту після кроку
  /** Крок чекає на рішення людини або з’являється лише після нього */
  gate?: boolean; when?: 'approved' | 'rejected';
}
export const GOAL = tr('Створи REST API для задач на Spring Boot: CRUD, PostgreSQL, інтеграційні тести.');
export const PLAN = [tr('Каркас проєкту: pom.xml, налаштування'), tr('Модель і репозиторій'), tr('Сервіс і контролер'), tr('Інтеграційні тести'), tr('Запустити тести, виправити помилки'), tr('Рев’ю та pull request')];

const pkg = 'src/main/java/com/example/tasks';
const POM = tr(`<project xmlns="http://maven.apache.org/POM/4.0.0">
  <modelVersion>4.0.0</modelVersion>
  <parent>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-parent</artifactId>
    <version>3.5.0</version>
  </parent>
  <groupId>com.example</groupId>
  <artifactId>tasks</artifactId>
  <version>0.0.1-SNAPSHOT</version>
  <properties><java.version>21</java.version></properties>
  <dependencies>
    <!-- скорочено: web, data-jpa, validation, postgresql -->
    <!-- test: starter-test, spring-boot-testcontainers, testcontainers:postgresql -->
  </dependencies>
</project>`);
const YML = `spring:
  application.name: tasks
  datasource:
    url: jdbc:postgresql://localhost:5432/tasks
    username: tasks
    password: \${DB_PASSWORD}
  jpa.hibernate.ddl-auto: update`;
const ENTITY = `@Entity
public class Task {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotBlank
    private String title;

    private boolean done;

    // getters, setters
}`;
const REPO = `public interface TaskRepository extends JpaRepository<Task, Long> {
}`;
const service = (fixed: boolean) => `@Service
public class TaskService {
    private final TaskRepository repository;

    public TaskService(TaskRepository repository) {
        this.repository = repository;
    }

    public Task get(long id) {
        return repository.findById(id)
                .orElseThrow(${fixed ? '() -> new TaskNotFoundException(id)' : ''});
    }

    public List<Task> list() {
        return repository.findAll();
    }

    public Task create(Task task) {
        return repository.save(task);
    }

    public void delete(long id) {
        repository.delete(get(id));
    }
}`;
const controller = (valid: boolean) => `@RestController
@RequestMapping("/api/tasks")
public class TaskController {
    private final TaskService service;

    public TaskController(TaskService service) {
        this.service = service;
    }

    @GetMapping
    public List<Task> list() {
        return service.list();
    }

    @GetMapping("/{id}")
    public Task get(@PathVariable long id) {
        return service.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Task create(${valid ? '@Valid ' : ''}@RequestBody Task task) {
        return service.create(task);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id) {
        service.delete(id);
    }
}`;
const test = (extra: boolean) => `@Testcontainers
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
class TaskApiTest {
    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> db = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    TestRestTemplate http;

    @Test
    void returns404ForMissingTask() {
        var response = http.getForEntity("/api/tasks/999", String.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }
${extra ? `
    @Test
    void rejectsBlankTitle() {
        var response = http.postForEntity("/api/tasks", Map.of("title", " "), String.class);
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
    }
` : ''}
    // createsTask, listsTasks, deletesTask
}`;
const NOT_FOUND = `@ResponseStatus(HttpStatus.NOT_FOUND)
public class TaskNotFoundException extends RuntimeException {
    public TaskNotFoundException(long id) {
        super("Task " + id + " not found");
    }
}`;

export const BEATS: Beat[] = [
  { title: tr('Запит'), text: tr('Користувач ставить мету, а не описує кроки. Як до неї дійти, вирішить агент.'), term: 'prompt', path: ['user', 'guard'], payload: tr('мета'), result: GOAL, tokens: 0 },
  { title: tr('Guardrails перевіряють вхід'), text: tr('Звичайний код перевіряє запит і призначає межі: писати лише в /workspace, мережа за списком, push після схвалення.'), term: 'guardrails', path: ['guard', 'orch'], payload: tr('дозволено'), result: tr('write: /workspace/**\nnetwork: docs.spring.io, repo.maven.apache.org\ngit push: потрібне схвалення\nmax_steps: 40'), tokens: 0 },
  { title: tr('Згадує домовленості'), text: tr('Модель не пам’ятає минулих сесій, тому оркестратор дістає збережені нотатки й додає їх у контекст.'), term: 'agent-memory', path: ['memory', 'orch'], payload: tr('нотатки'), result: tr('- Java 21, Maven, без Lombok\n- інтеграційні тести з Testcontainers'), tokens: 1900 },
  { title: tr('Шукає стандарти команди'), text: tr('RAG знаходить внутрішній документ про код. У вагах моделі його немає.'), term: 'rag', path: ['orch', 'rag', 'vdb'], payload: tr('пошук'), call: { name: 'search_docs', args: { query: tr('стандарти коду Java'), top_k: 3 } }, result: tr('«Контролер лише приймає запит, бізнес-логіка живе в сервісі, доступ до даних — у репозиторії.»'), tokens: 2600 },
  { title: tr('LLM отримує контекст'), text: tr('Оркестратор складає інструкції, мету, нотатки, документ і схеми інструментів та викликає модель.'), term: 'orchestrator', path: ['orch', 'llm'], payload: tr('контекст'), result: tr('system + tools + мета + нотатки + документ'), tokens: 5200 },
  { title: tr('План'), text: tr('Модель розбиває мету на пункти. План лежить у контексті, тому агент бачить, що вже зроблено.'), term: 'planner', path: ['llm', 'orch', 'planner'], payload: tr('6 пунктів'), plan: 0, tokens: 5600 },
  { title: 'Function calling', text: tr('Модель нічого не запускає сама. Вона повертає JSON з назвою інструмента й аргументами, а виконує його код.'), term: 'function-calling', path: ['llm', 'orch', 'tools', 'fs'], payload: 'write_file', call: { name: 'write_file', args: { path: 'pom.xml', content: '<project>…' } }, result: tr('ok, створено 2 файли'), files: [{ path: 'pom.xml', content: POM }, { path: 'src/main/resources/application.yml', content: YML }], plan: 1, tokens: 7100 },
  { title: tr('Модель і репозиторій'), text: tr('Той самий цикл повторюється: рішення, виклик, результат, наступне рішення.'), term: 'tools', path: ['orch', 'tools', 'fs'], payload: 'write_file ×2', call: { name: 'write_file', args: { path: `${pkg}/Task.java`, content: '@Entity…' } }, result: 'ok', files: [{ path: `${pkg}/Task.java`, content: ENTITY }, { path: `${pkg}/TaskRepository.java`, content: REPO }], plan: 2, tokens: 8300 },
  { title: tr('Сервіс і контролер'), text: tr('Поділ на шари взято зі знайденого стандарту. В одному рядку сервісу ховається помилка.'), term: 'tools', path: ['orch', 'tools', 'fs'], payload: 'write_file ×2', call: { name: 'write_file', args: { path: `${pkg}/TaskService.java`, content: '@Service…' } }, result: 'ok', files: [{ path: `${pkg}/TaskService.java`, content: service(false) }, { path: `${pkg}/TaskController.java`, content: controller(false) }], plan: 3, tokens: 10400 },
  { title: tr('Читає документацію через MCP'), text: tr('Браузер підключено як MCP-сервер. Для агента це ще один інструмент зі схемою.'), term: 'mcp', path: ['orch', 'mcp', 'browser'], payload: 'tools/call', call: { name: 'browser_open', args: { url: 'https://docs.spring.io/spring-boot/', find: 'Testcontainers @ServiceConnection' }, via: 'mcp' }, result: tr('@ServiceConnection сам передає адресу контейнера в налаштування datasource.'), tokens: 13200 },
  { title: tr('Пише тести'), text: tr('Тести потрібні й самому агенту: без них він не дізнається, чи код працює.'), term: 'tools', path: ['orch', 'tools', 'fs'], payload: 'write_file', call: { name: 'write_file', args: { path: 'src/test/java/com/example/tasks/TaskApiTest.java', content: '@SpringBootTest…' } }, result: 'ok', files: [{ path: 'src/test/java/com/example/tasks/TaskApiTest.java', content: test(false) }], plan: 4, tokens: 14500 },
  { title: tr('Тести падають'), text: tr('Команда виконується в ізольованому sandbox. Код завершення та журнал повертаються моделі як результат інструмента.'), term: 'code-execution', path: ['orch', 'tools', 'code'], payload: 'mvn test', call: { name: 'run_command', args: { command: 'mvn test', timeout_s: 300 } }, result: 'exit code 1', log: ['$ mvn test', '[ERROR] TaskApiTest.returns404ForMissingTask', 'expected: 404 NOT_FOUND', ' but was: 500 INTERNAL_SERVER_ERROR', 'Caused by: java.util.NoSuchElementException: No value present', '    at TaskService.get(TaskService.java:11)', '[ERROR] Tests run: 4, Failures: 1, Errors: 0, Skipped: 0'], tokens: 16900 },
  { title: tr('Розбирає причину'), text: tr('Модель пов’язує рядок журналу з кодом: порожній orElseThrow() кидає NoSuchElementException, і Spring відповідає 500.'), term: 'llm', path: ['orch', 'llm'], payload: tr('журнал'), result: tr('Потрібен власний виняток зі статусом 404. Змінити TaskService, додати TaskNotFoundException.'), tokens: 17400 },
  { title: tr('Виправляє код'), text: tr('Точкова правка замість переписування файлу: менше токенів і менше шансів щось зламати.'), term: 'tools', path: ['llm', 'orch', 'tools', 'fs'], payload: 'edit_file', call: { name: 'edit_file', args: { path: `${pkg}/TaskService.java`, old: '.orElseThrow()', new: '.orElseThrow(() -> new TaskNotFoundException(id))' } }, result: tr('ok, змінено 1 рядок'), diff: '-                .orElseThrow();\n+                .orElseThrow(() -> new TaskNotFoundException(id));', files: [{ path: `${pkg}/TaskService.java`, content: service(true), edited: true }, { path: `${pkg}/TaskNotFoundException.java`, content: NOT_FOUND }], tokens: 18100 },
  { title: tr('Тести проходять'), text: tr('Перевірка, а не впевненість моделі, вирішує, що пункт виконано.'), term: 'code-execution', path: ['orch', 'tools', 'code'], payload: 'mvn test', call: { name: 'run_command', args: { command: 'mvn test', timeout_s: 300 } }, result: 'exit code 0', log: ['$ mvn test', '[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0'], plan: 5, tokens: 18600 },
  { title: tr('Рев’ю субагента'), text: tr('Окремий агент із чистим контекстом читає лише зміни. Він не бачив міркувань автора й тому помічає більше.'), term: 'multi-agent', path: ['orch', 'multi'], payload: 'diff', call: { name: 'delegate', args: { agent: 'reviewer', task: tr('Перевір зміни в tasks API') } }, result: tr('TaskController.create: немає @Valid, тому порожня назва зберігається. Додай тест на 400.'), tokens: 19000 },
  { title: tr('Виправляє зауваження'), text: tr('Агент додає @Valid і новий тест, а потім знову запускає всі тести.'), term: 'code-execution', path: ['orch', 'tools', 'code'], payload: 'edit + mvn test', call: { name: 'edit_file', args: { path: `${pkg}/TaskController.java`, old: 'create(@RequestBody', new: 'create(@Valid @RequestBody' } }, result: 'exit code 0', diff: '-    public Task create(@RequestBody Task task) {\n+    public Task create(@Valid @RequestBody Task task) {', files: [{ path: `${pkg}/TaskController.java`, content: controller(true), edited: true }, { path: 'src/test/java/com/example/tasks/TaskApiTest.java', content: test(true), edited: true }], log: ['$ mvn test', '[INFO] Tests run: 5, Failures: 0, Errors: 0, Skipped: 0'], tokens: 20300 },
  { title: tr('Потрібне схвалення'), text: tr('Push змінює спільний репозиторій, тому правило зупиняє агента. Вирішуєш ти: кнопки в панелі ліворуч.'), term: 'hitl', path: ['orch', 'human'], payload: 'git push?', call: { name: 'git_push', args: { branch: 'feature/tasks-api', open_pull_request: true } }, gate: true, tokens: 20500 },
  { title: 'Pull request', text: tr('Після схвалення агент викликає API системи контролю версій.'), term: 'apis', path: ['orch', 'mcp', 'api'], payload: 'create_pr', call: { name: 'create_pull_request', args: { title: 'Task API', base: 'main', head: 'feature/tasks-api' }, via: 'mcp' }, result: tr('PR відкрито, чекає на рев’ю людини'), plan: 6, when: 'approved', tokens: 20900 },
  { title: tr('Відмову враховано'), text: tr('Відмова — теж результат інструмента. Агент не шукає обхідного шляху й лишає зміни в локальній гілці.'), term: 'hitl', path: ['human', 'orch', 'llm'], payload: tr('відхилено'), result: tr('Користувач відхилив push. Зміни лишаються у feature/tasks-api.'), plan: 5, when: 'rejected', tokens: 20800 },
  { title: tr('Записує нотатку'), text: tr('У пам’ять іде лише те, що стане в пригоді наступного разу, а не весь журнал.'), term: 'agent-memory', path: ['orch', 'memory'], payload: tr('нотатка'), call: { name: 'save_note', args: { text: tr('Для «не знайдено» в REST API команда використовує власний виняток зі статусом 404') } }, result: 'ok', tokens: 21200 },
  { title: tr('Готово'), text: tr('Агент зупиняється, бо план виконано й тести зелені, і звітує про зроблене та відкрите.'), term: 'response', path: ['llm', 'orch', 'user'], payload: tr('звіт'), result: '', tokens: 21600 },
];
export type Decision = 'approved' | 'rejected' | null;
export const beatsFor = (d: Decision) => BEATS.filter((b) => !b.when || b.when === (d ?? 'approved'));
export const GATE = BEATS.findIndex((b) => b.gate);
export const finalReport = (d: Decision) => tr`Task API готовий: CRUD, PostgreSQL, 5 тестів проходять. Дорогою виправив відповідь 500 → 404 і перевірку порожньої назви. ${d === 'rejected' ? tr('Push відхилено: зміни в локальній гілці feature/tasks-api.') : tr('Pull request чекає на твоє рев’ю.')}`;

/** Стан проєкту після кроку i: файли накопичуються, пізніша версія замінює ранішу. */
export function projectAt(beats: Beat[], i: number) {
  const files = new Map<string, FileChange & { at: number }>(), log: string[] = [];
  let plan = -1;
  beats.slice(0, i + 1).forEach((b, k) => { b.files?.forEach((f) => files.set(f.path, { ...f, at: k })); if (b.log) log.push(...b.log, ''); if (b.plan !== undefined) plan = b.plan; });
  return { files: [...files.values()], log, plan };
}

/** Маленький справжній рушій правил: перше правило, що збіглося, вирішує. */
export type Verdict = 'allow' | 'ask' | 'deny';
export interface ToolCall { tool: string; arg: string }
const RULES: { verdict: Verdict; why: string; test: (c: ToolCall) => boolean }[] = [
  { verdict: 'deny', why: tr('шлях поза /workspace'), test: (c) => c.tool.endsWith('_file') && (!c.arg.startsWith('/workspace/') || c.arg.includes('..')) },
  { verdict: 'deny', why: tr('руйнівна команда'), test: (c) => c.tool === 'run_command' && /\brm\s+-\w*[rf]|\bdrop\s+(table|database)\b|\bmkfs\b/i.test(c.arg) },
  { verdict: 'deny', why: tr('домену немає у списку дозволених'), test: (c) => c.tool === 'browser_open' && !/^https:\/\/(docs\.spring\.io|repo\.maven\.apache\.org)\//.test(c.arg) },
  { verdict: 'ask', why: tr('змінює спільну систему'), test: (c) => c.tool === 'git_push' || (c.tool === 'run_command' && /\bgit\s+push\b|\bkubectl\s+apply\b|\bdeploy\b/.test(c.arg)) },
];
export function checkPolicy(c: ToolCall): { verdict: Verdict; why: string } {
  const r = RULES.find((x) => x.test(c));
  return r ? { verdict: r.verdict, why: r.why } : { verdict: 'allow', why: tr('у межах дозволеного') };
}
