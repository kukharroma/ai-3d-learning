import type { Article } from '../../types';

export const ARTICLES: Article[] = [
  {
    id: 'ai',
    what: {
      beginner: 'A common name for programs that do tasks which usually need a human mind: recognizing a voice, playing chess, answering a question. A navigation app that finds the best route belongs here too.',
      engineer: 'A field that brings together different methods: state space search, rules and expert systems, planning, **Machine Learning**. The nesting is AI ⊃ ML ⊃ DL. An expert system with hundreds of rules is also AI, even though it learns nothing by itself.',
      deep: 'There is no single strict definition. In Russell and Norvig’s textbook, AI studies rational agents: systems that choose the action with the highest expected utility. In practice the boundary moves. Once a task becomes routine (OCR, route planning), people stop calling it AI. There is no generally accepted criterion for AGI, or “general” intelligence, either.',
    },
    why: 'Some tasks are impossible or too expensive to describe with an exact algorithm. AI methods give an acceptable answer where there are too many options for exhaustive search and a person cannot state all the rules.',
    how: {
      beginner: 'There are several ways. A person can write down rules. A program can try options in advance, like a chess player who calculates moves. Or it can learn from examples, the way a child learns to recognize cats.',
      engineer: '- **Rules**: an expert writes down the knowledge, and an engine applies it.\n- **Search and planning**: A*, minimax and MCTS explore states and evaluate them.\n- **ML**: the developer defines the shape of the function, and an algorithm fits the numbers in it to data.\n\nReal systems combine these approaches.',
      deep: 'Deep Blue, which beat Kasparov in 1997, relied on search with an evaluation function that people wrote. AlphaGo combined MCTS with neural networks: they propose moves and evaluate the position. Hybrids are common in production too: an ML model produces a score, rules impose hard constraints, and a solver builds the final decision. Rules are easy to check, but they break on exceptions. Trained models are flexible, but they fail probabilistically and need monitoring.',
    },
    io: { in: 'A description of the situation: text, an image, a game state, sensor readings, a table row', out: 'A decision, a prediction, a plan of action or new content' },
    related: [
      { id: 'ml', how: 'the largest branch of AI today: behavior is taken from data' },
      { id: 'dl', how: 'the part of ML behind most recent advances' },
      { id: 'cv', how: 'an applied area of AI that works with images' },
      { id: 'nlp', how: 'an applied area of AI that works with language' },
      { id: 'agent', how: 'a system that perceives an environment and acts in it to reach a goal' },
    ],
    example: 'You can build a spam filter in two ways. A hundred rules written by experts, such as “the subject contains the word WINNER”, are symbolic AI. A model that worked out the signs of spam by itself from a million emails is ML, a narrower part of AI.',
    code: { lang: 'java', src: `// Two AI implementations behind one interface
interface FraudDetector { boolean isFraud(Payment p); }

// Symbolic AI: a person wrote down the knowledge
final class RuleBased implements FraudDetector {
    public boolean isFraud(Payment p) {
        return p.amount() > 50_000 && !p.country().equals(p.cardCountry());
    }
}

// ML: an algorithm fitted the weights to the payment history
final class Learned implements FraudDetector {
    private final double[] w;
    private final double b;

    Learned(double[] w, double b) { this.w = w; this.b = b; }

    public boolean isFraud(Payment p) {
        return sigmoid(dot(w, features(p)) + b) > 0.9;
    }
}` },
    analogy: 'The word “persistence”. It names the goal, keeping data, but says nothing about the mechanism: it could be PostgreSQL, Redis with AOF, or a file on disk. The word “AI” also names a goal. When someone says “let’s add AI”, an architect asks the same questions: which mechanism exactly, with what guarantees and at what cost?',
    without: 'Only tasks with an exact algorithm would remain: sorting, accounting, transactions. Speech recognition, translation and search by meaning would have to go back to people.',
  },
  {
    id: 'ml',
    what: {
      beginner: 'A way to create a program from examples, without step-by-step instructions. You show the program many cases, and it finds the pattern in them by itself.',
      engineer: 'A branch of AI in which a function $f_\\theta(x)$ is defined with free parameters $\\theta$, and an algorithm picks their values so that the error on the data is minimal. Paradigms: supervised, unsupervised and reinforcement learning. Models: linear models, trees, ensembles, neural networks.',
      deep: 'The goal of training is a small error on **new** data. So the dataset is split into train, validation and test sets, and regularization limits model complexity. ML is broader than DL: on tabular data, gradient boosting (XGBoost, LightGBM, CatBoost) often matches neural networks and is cheaper at inference.',
    },
    why: 'Sometimes a pattern is there in the data, but nobody can write it down as rules: hundreds of weak signs of fraud, a customer’s taste, tomorrow’s demand. ML turns accumulated data into such a function and lets you train it again when the world changes.',
    how: {
      beginner: 'The program makes a guess, compares it with the right answer and slightly adjusts its internal settings. After thousands of such attempts its guesses become accurate.',
      engineer: '- **Training**: data `[n, features]` passes through the model, the loss measures the error, and the optimizer changes $\\theta$.\n- **Inference**: $\\theta$ is frozen, and a new example `[features]` gives a prediction.\n\nTraining runs occasionally, while inference runs on every request.',
      deep: 'Typical production failures come from data. **Data leakage**: a feature contains the answer from the future. **Training-serving skew**: different code computes the features in training and in the service. **Drift**: the input distribution has changed. The defences are a time-based data split, shared feature code, dataset versioning and distribution monitoring. Not all training uses gradients: decision trees grow by greedily choosing thresholds.',
    },
    io: { in: 'A dataset: a feature matrix `[n, d]` and, if available, labels `[n]`', out: 'Trained parameters $\\theta$, with which the function predicts for a new $x$' },
    related: [
      { id: 'ai', how: 'the broader field: ML is one of its branches' },
      { id: 'dl', how: 'the part of ML that uses multilayer neural networks' },
      { id: 'supervised', how: 'the paradigm in which the right answers are known' },
      { id: 'unsupervised', how: 'the paradigm without manual labeling' },
      { id: 'rl', how: 'the paradigm with a reward in place of an answer' },
    ],
    example: 'The data follows $y = 2x$, but the model does not know that. It has one parameter $w = 0$ and one example: $x = 3$, $y = 6$. With squared error and a learning rate of 0.05, three steps give $w = 1{.}8$, then $1{.}98$, then $1{.}998$.',
    formula: { tex: '\\hat{\\theta} = \\arg\\min_{\\theta} \\frac{1}{N} \\sum_{i=1}^{N} L\\big(f_{\\theta}(x_i),\\, y_i\\big)', note: '$f_\\theta$ is the model, $\\theta$ its parameters, $(x_i, y_i)$ an example with its answer, $L$ the loss function, $N$ the number of examples, $\\hat{\\theta}$ the parameters found.' },
    code: { lang: 'java', src: `// Model y = w * x + b. The loop finds w and b, not the developer
static double[] fit(double[] x, double[] y, double lr, int steps) {
    double w = 0, b = 0;
    for (int s = 0; s < steps; s++) {
        double gw = 0, gb = 0;
        for (int i = 0; i < x.length; i++) {
            double error = w * x[i] + b - y[i];
            gw += 2 * error * x[i] / x.length;   // derivative of loss w.r.t. w
            gb += 2 * error / x.length;          // derivative of loss w.r.t. b
        }
        w -= lr * gw;                            // step against the gradient
        b -= lr * gb;
    }
    return new double[] {w, b};
}` },
    analogy: 'The PostgreSQL query planner. Developers wrote the cost formulas, but the choice of plan depends on statistics that `ANALYZE` collected from your tables. In ML, a person also defines the shape of the model, and the numbers come from data. They share the same ailment: stale statistics give bad plans, and stale training data gives bad predictions.',
    without: 'You would have to code every pattern by hand. That is fine for calculating tax, but recommendations or speech recognition need too many rules, and the rules go out of date faster than you can write them.',
  },
  {
    id: 'dl',
    what: {
      beginner: 'Learning from examples in which the program takes a picture or a text apart gradually, layer by layer. The first layers notice small details, and the later ones assemble them into a whole.',
      engineer: 'A branch of ML where the model is a neural network with many consecutive layers. Each layer turns a tensor of features into a new one: `[batch, d_in]` → `[batch, d_out]`. The main difference from classical ML: a person does not design the features. The network learns them together with the solution.',
      deep: 'There is no exact line for what counts as “deep”; it usually means several hidden layers or more. Depth lets a network reuse intermediate features, so a deep network can represent some functions far more compactly than a shallow one. DL took off thanks to large datasets, GPUs and good techniques: ReLU, residual connections, normalization, adaptive optimizers.',
    },
    why: 'Inventing good features by hand for pixels, sound and text is very hard. DL learns them from raw data. Quality usually keeps improving as the data, the model size and the compute grow, while classical methods hit a plateau earlier.',
    how: {
      beginner: 'Picture an assembly line. The first worker finds lines in a photo, the second builds circles and corners from them, the third sees an ear or an eye, and the last one says “cat”. Each learned their role by themselves, from examples.',
      engineer: '- **Forward**: the tensor passes through the layers, and each one multiplies it by a weight matrix and applies a nonlinearity.\n- **Loss**: the output is compared with the target.\n- **Backward**: the chain rule gives gradients for the weights of all layers in one pass.\n- **Step**: the optimizer updates the weights.\n\nThe loop repeats over mini-batches while quality on the validation set keeps improving.',
      deep: 'On the way back the gradient is multiplied by each layer’s Jacobian, so in deep networks it can vanish or explode. Residual connections, normalization, careful initialization and gradient clipping counter this. Large models are trained in mixed precision (often BF16) on many GPUs. The price of quality: a need for data and compute, weak interpretability, and unpredictable behavior on inputs unlike the training data.',
    },
    io: { in: 'A tensor of raw data: pixels `[batch, 3, H, W]` or token IDs `[batch, seq]`', out: 'A prediction tensor: class scores `[batch, classes]` or token logits `[batch, seq, vocab]`' },
    related: [
      { id: 'ml', how: 'the broader field: DL is one of its branches' },
      { id: 'nn', how: 'the family of models that DL is built on' },
      { id: 'transformer', how: 'currently the most common deep network architecture for text' },
      { id: 'backprop', how: 'computes gradients for all layers of the network' },
      { id: 'gpu', how: 'makes training deep networks practical' },
    ],
    example: 'A network for 28×28 handwritten digits has layer sizes 784 → 256 → 64 → 10. The first transition has $784 \\cdot 256 + 256 = 200{,}960$ parameters, then 16,448 and 650, for a total of 218,058. No person set any of these numbers.',
    formula: { tex: 'h_l = \\sigma\\left(W_l\\, h_{l-1} + b_l\\right), \\quad l = 1 \\dots L', note: '$h_0$ is the input, $h_l$ the output of layer $l$, $W_l$ and $b_l$ its weights and biases, $\\sigma$ the activation function, $L$ the number of layers. The last layer is usually left without an activation.' },
    code: { lang: 'python', src: `import torch
from torch import nn

# Each layer builds features from the features of the previous one
model = nn.Sequential(
    nn.Linear(784, 256), nn.ReLU(),
    nn.Linear(256, 64), nn.ReLU(),
    nn.Linear(64, 10),
)
opt = torch.optim.AdamW(model.parameters(), lr=1e-3)

for images, labels in loader:          # images: [batch, 784]
    logits = model(images)             # [batch, 10]
    loss = nn.functional.cross_entropy(logits, labels)
    opt.zero_grad()
    loss.backward()                    # gradients for all layers
    opt.step()                         # updates 218,058 numbers` },
    analogy: 'A compiler with several intermediate representations: text → AST → IR → machine code. Each stage presents the same program in a form more convenient for the next one. The difference is authorship: engineers designed the compiler’s representations, while in DL training found them, and people mostly cannot understand them.',
    without: 'ML would go back to features that experts design by hand. Tasks on tables would hardly suffer, but modern speech recognition, machine translation and LLMs would disappear.',
  },
  {
    id: 'nn',
    what: {
      beginner: 'A large mesh of simple elements. Each one receives a few numbers, mixes them in its own proportions and passes the result on. The network works out the proportions by itself during training.',
      engineer: 'A family of ML models: a graph of differentiable operations in which layers multiply a tensor by a weight matrix, add a bias and apply a nonlinearity. The architecture (MLP, CNN, RNN, Transformer) determines the shape of the graph, and the weights determine the behavior.',
      deep: 'The universal approximation theorem: one hidden layer with a non-polynomial activation can approximate any continuous function on a compact set arbitrarily well. It does not say how many neurons you need or whether training will find them. The resemblance to the brain is mostly historical: matrices with gradient descent do not model biological neurons. A network with one hidden layer is usually not counted as DL.',
    },
    why: 'You need a function that is flexible enough for complex dependencies and also differentiable, so that millions of parameters can be fitted using gradients. Matrix operations also parallelize well on a GPU.',
    how: {
      beginner: 'Numbers enter on one side and pass through several rows of elements. Each row works with what the previous one passed on. The output is one or a few numbers, such as how confident the network is that there is a dog in the photo.',
      engineer: '- Input: a batch of vectors `[batch, d_in]`.\n- The linear part of a layer: $z = xW^{\\top} + b$, where $W$ has shape `[d_out, d_in]`.\n- The nonlinearity is applied to each element of $z$.\n- The output `[batch, d_out]` becomes the input of the next layer.\n\nTraining moves $W$ and $b$ against the gradient of the loss.',
      deep: 'The architecture encodes assumptions about the data. A CNN assumes locality and the same features anywhere in the image, an RNN assumes sequential order. A Transformer makes fewer assumptions and usually needs more data in return. Frameworks either build the graph on the fly (PyTorch eager) or compile it (`torch.compile`, XLA). Between systems a network is passed as a graph in ONNX, or as just the weights in safetensors, separate from the architecture code.',
    },
    io: { in: 'A numeric tensor: features, pixels or token vectors, for example `[batch, d_in]`', out: 'A tensor `[batch, d_out]`: class scores, a prediction or a hidden representation for the next network' },
    related: [
      { id: 'neuron', how: 'the smallest computing element of the network' },
      { id: 'dl', how: 'the field that studies and uses multilayer networks' },
      { id: 'activation', how: 'provides nonlinearity, without which the layers would collapse into one' },
      { id: 'weights-biases', how: 'the numbers that store everything learned' },
      { id: 'backprop', how: 'computes how to change each weight' },
    ],
    example: 'A single straight line cannot separate XOR, but two hidden neurons are enough: $h_1 = \\max(0, x_1 + x_2)$, $h_2 = \\max(0, x_1 + x_2 - 1)$, $y = h_1 - 2h_2$. For input $(1, 1)$ we get $2 - 2 \\cdot 1 = 0$, and for $(1, 0)$ we get $1 - 0 = 1$.',
    formula: { tex: 'y = W_2\\, \\sigma\\left(W_1 x + b_1\\right) + b_2', note: 'A network with one hidden layer. $x$ is the input, $W_1, b_1$ the weights and biases of the hidden layer, $\\sigma$ the activation, $W_2, b_2$ the weights and biases of the output layer, $y$ the output.' },
    code: { lang: 'java', src: `// A 2 → 2 → 1 network with ready-made weights that computes XOR
static final float[][] W1 = {{1, 1}, {1, 1}};
static final float[] B1 = {0, -1};
static final float[][] W2 = {{1, -2}};
static final float[] B2 = {0};

static float[] linear(float[][] w, float[] x, float[] b) {
    float[] out = b.clone();
    for (int i = 0; i < w.length; i++)
        for (int j = 0; j < x.length; j++)
            out[i] += w[i][j] * x[j];
    return out;
}

static float xor(float x1, float x2) {
    float[] h = linear(W1, new float[] {x1, x2}, B1);
    for (int i = 0; i < h.length; i++)
        h[i] = Math.max(0, h[i]);        // ReLU
    return linear(W2, h, B2)[0];
}` },
    analogy: 'One JAR with different `application.yml` files. The network architecture is the code, and the weights are external configuration. The same code with a different weights file turns a general model into a medical one or a coding assistant. The limit of the analogy: an optimizer wrote this “configuration” of millions of numbers, and editing it by hand is nearly hopeless.',
    without: 'DL would lose its model, because it is built on it. Linear models, trees and ensembles would remain. They cope with tables, but raw sound, pixels and text would again need features invented by people.',
  },
  {
    id: 'genai',
    what: {
      beginner: 'Programs that create new things: text, images, music, code. They have studied many samples and now make similar things, usually without repeating them word for word.',
      engineer: 'Models that learn the data distribution $p(x)$, or the conditional $p(x \\mid c)$, and can draw new samples from it. A discriminative model instead estimates $p(y \\mid x)$: it answers a question about an existing object. LLMs are just one kind: images, sound and video are often generated by diffusion models.',
      deep: 'The main families are autoregressive models, diffusion and flow matching, VAE, GAN and normalizing flows. They differ in whether the exact likelihood is available (yes for autoregression and normalizing flows, no for GAN), how many passes one sample takes and whether the model covers the whole distribution. The line between these and discriminative methods depends on what is modeled: Naive Bayes classifies, but it does so through $p(x \\mid y)\\,p(y)$, so it is also generative.',
    },
    why: 'A lot of work consists of creating content: a draft email, an illustration, test data, code from a description. A classifier cannot help here, because it chooses from a ready list, while the number of possible answers is practically infinite.',
    how: {
      beginner: 'The program starts with a blank page or with random noise. Step by step it adds what fits best with your description and with what it has already made. A bit of randomness makes every result different.',
      engineer: '- **Training**: the parameters are chosen so that $p_\\theta$ gets close to the distribution of the dataset. For example, you maximize the likelihood or teach a network to remove noise.\n- **Condition** $c$ (prompt, class, image) is encoded into vectors.\n- **Sampling**: an autoregressive model adds one token at a time, while a diffusion model cleans the whole tensor in several steps.',
      deep: 'During generation you control the trade-off between quality and diversity: temperature and top-p in LLMs, classifier-free guidance in diffusion. Evaluation is hard because there is no single right answer: people use FID for images, pairwise comparisons by humans, or grading by another model. Production risks: made-up facts, verbatim reproduction of training data, copyright, content provenance (C2PA, watermarks).',
    },
    io: { in: 'A condition $c$: a prompt, an image, a class or nothing; plus a source of randomness', out: 'A new sample $x$: text, an image, sound, video or code' },
    related: [
      { id: 'llm', how: 'generative models for text and code' },
      { id: 'diffusion', how: 'a family of generative models common for images, video and sound' },
      { id: 'lmm', how: 'combine several kinds of data; some of them also create images or sound' },
      { id: 'sampling', how: 'the step where a specific option is drawn from the distribution' },
    ],
    example: 'Looking at a photo, a classifier says “cat, 97%”. A generative model, given the word “cat”, creates a photo of a cat that never existed.',
    formula: { tex: 'x \\sim p_{\\theta}(x \\mid c)', note: '$x$ is a new sample, $c$ a condition such as a prompt, $\\theta$ the model parameters. The sign $\\sim$ means “draw a random sample from the distribution”.' },
    code: { lang: 'java', src: `// The simplest generative model: which word follows which
final class Bigram {
    private final Map<String, List<String>> next = new HashMap<>();
    private final Random rnd = new Random();

    void train(String[] corpus) {
        for (int i = 0; i + 1 < corpus.length; i++)
            next.computeIfAbsent(corpus[i], k -> new ArrayList<>())
                .add(corpus[i + 1]);
    }

    String generate(String word, int maxWords) {
        var out = new StringBuilder(word);
        for (int i = 1; i < maxWords && next.containsKey(word); i++) {
            List<String> seen = next.get(word);       // frequencies = probabilities
            word = seen.get(rnd.nextInt(seen.size()));
            out.append(' ').append(word);
        }
        return out.toString();
    }
}` },
    analogy: 'A validator versus a test data generator. Bean Validation looks at a finished object and returns a verdict: that is how a discriminative model works. A generator that has learned the distributions and correlations of the columns in a production database produces plausible rows that were never in the table. Plausible does not mean true: a synthetic customer looks real but has no account.',
    without: 'Models that score, search and predict would remain. They would filter out spam, but they would not write a reply to an email.',
  },
  {
    id: 'llm',
    what: {
      beginner: 'A program that has read an enormous amount of text and learned to continue it. You write a question, and it adds the most natural continuation word by word, which is the answer.',
      engineer: 'A neural network, usually a decoder-only Transformer, that receives token IDs `[batch, seq]` and returns logits `[batch, seq, vocab]`. The logits at the last position give the distribution of the next token. Example: Llama 3.1 8B has 32 layers, a token vector of 4096 numbers and a vocabulary of 128,256 tokens.',
      deep: 'Nobody has fixed where “large” begins. A base model only continues text; SFT, RLHF or DPO teach it to follow instructions. A common variant of the architecture is Mixture of Experts: in Mixtral 8x7B each layer has 8 experts, and only 2 work on any one token. An LLM is part of generative AI, and it becomes an agent only together with tools and a loop.',
    },
    why: 'One model does tasks that used to need separately trained models: translation, summarization, field extraction, writing code. You describe a new task as text in the prompt, with no new dataset.',
    how: {
      beginner: 'The model reads all of your text and weighs which word fits best next. It picks one, appends it and repeats everything again. This is how a long answer appears, word by word.',
      engineer: '- A tokenizer splits the text into tokens and replaces them with IDs.\n- The embedding table gives a vector for each ID.\n- Transformer layers update the vectors to reflect the context.\n- The last linear layer gives logits, and softmax turns them into probabilities.\n- The chosen token is appended to the input, and the loop repeats.',
      deep: 'Pre-training minimizes the cross-entropy of the next token. This objective rewards a plausible continuation, and the model has no separate fact check; hence hallucinations. In production, teams watch TTFT (time to first token), speed in tokens per second and the price per token. That is why KV cache, continuous batching, quantization and reuse of a shared prefix matter. Even at temperature 0 answers can differ: the order of floating-point operations depends on the composition of the batch.',
    },
    io: { in: 'Token IDs of the whole context `[batch, seq]`', out: 'Logits `[batch, seq, vocab]`, from which one next token is chosen' },
    related: [
      { id: 'transformer', how: 'the architecture most LLMs are built on' },
      { id: 'genai', how: 'the broader category: LLMs generate text, other models generate images or sound' },
      { id: 'nlp', how: 'the field of tasks for which LLMs have become a universal tool' },
      { id: 'pre-training', how: 'the stage where the model acquires most of its knowledge' },
      { id: 'lmm', how: 'an extension of LLMs to images, sound and video' },
    ],
    example: 'Llama 3.1 8B has about 8 billion parameters. In BF16 that is 2 bytes per number, or roughly 16 GB for the weights alone. For the input “The capital of France is” the model scores all 128,256 tokens, and the highest scores should go to those that begin the word “Paris”.',
    formula: { tex: 'P(t_1, \\dots, t_n) = \\prod_{i=1}^{n} P\\left(t_i \\mid t_1, \\dots, t_{i-1}\\right)', note: '$t_i$ is the token at position $i$. The probability of the whole text is factored into a product of the probabilities of each token given the previous ones. These factors are exactly what the model computes.' },
    code: { lang: 'java', src: `// An LLM from outside: tokens in, scores for the next token out
interface LanguageModel { float[] nextTokenLogits(List<Integer> tokens); }

String complete(LanguageModel llm, Tokenizer tok, String prompt, int maxNew) {
    List<Integer> ids = new ArrayList<>(tok.encode(prompt));
    int start = ids.size();
    for (int i = 0; i < maxNew; i++) {
        float[] probs = softmax(llm.nextTokenLogits(ids));
        int next = sample(probs);
        if (next == tok.eosId()) break;     // the model decided to stop
        ids.add(next);                      // output becomes part of the input
    }
    return tok.decode(ids.subList(start, ids.size()));
}` },
    analogy: 'A stateless HTTP service. An LLM remembers nothing between requests, so the conversation state arrives in the request itself every time, like claims in a JWT. The weights do not change while it runs, like the code in a deployed image. KV cache and prompt caching are server-side caches: they speed up the response but do not change the contract.',
    without: 'Every language task would again need its own model with its own labeled dataset. Chat assistants, code generation from a description and most modern agents would lose their foundation.',
  },
  {
    id: 'lmm',
    what: {
      beginner: 'A language model that can also see and hear: it works with pictures, sound or video. You can show it a photo of your fridge and ask what to cook.',
      engineer: 'A model that accepts several modalities in one context. In a typical design a separate encoder turns an image into a sequence of vectors, and a projector maps them to the dimension of the LLM. For the Transformer layers these are sequence positions just like text tokens. The name VLM (Vision-Language Model) is narrower: only vision and language.',
      deep: 'There are three common designs.\n\n- **Projection into the context** (LLaVA): a ready-made vision encoder, a small projector, a ready-made LLM.\n- **Cross-attention** (Flamingo, Llama 3.2 Vision): visual features enter through additional attention layers.\n- **Early fusion** (Chameleon): images are quantized into discrete tokens of a shared vocabulary, and the model learns on the mixture from the start.\n\nThe first is the cheapest to train. The third also lets the model generate images with the same mechanism as text.',
    },
    why: 'A lot of information lives outside text: a screenshot of an error, a scanned invoice, a chart, the voice on a call. Chains such as “OCR, then LLM” or “speech recognition, then LLM” often lose the layout of elements and the intonation.',
    how: {
      beginner: 'The picture is cut into small squares. Each one is turned into a set of numbers that the language model understands. Then the model reads these squares together with the words of the question, like one long sentence.',
      engineer: 'The LLaVA-1.5 7B design:\n\n- a 336×336 image is split into 14×14 patches, $24 \\cdot 24 = 576$ in total;\n- CLIP ViT-L produces a tensor `[576, 1024]`;\n- a projector of two linear layers produces `[576, 4096]`;\n- these vectors join the sequence next to the text vectors, and the LLM generates the answer.',
      deep: 'Resolution costs tokens: doubling the side of an image quadruples the number of patches. So models merge neighboring patches, cut a large image into tiles or support variable resolution (Qwen2-VL). Typical weak spots: small text, exact object counting, spatial relations. A separate threat is prompt injection in the picture itself: the model may treat writing in an image as an instruction.',
    },
    io: { in: 'Text `[seq]` together with an image `[3, H, W]`, audio or video', out: 'Most often text; some models also return images or sound' },
    related: [
      { id: 'llm', how: 'usually serves as the language core of a multimodal model' },
      { id: 'cv', how: 'provides the encoder that turns pixels into features' },
      { id: 'transformer', how: 'processes patches and words in one sequence' },
      { id: 'context-window', how: 'an image takes up space in the context just like text' },
    ],
    example: 'A 336×336 image with a patch size of 14×14 takes 576 context positions. Double the side to 672 and you get 2304. For the question “what is in the photo?” the first option is usually enough, while small print in a screenshot of a stack trace needs a higher resolution.',
    formula: { tex: 'N_{img} = \\frac{H}{P} \\cdot \\frac{W}{P}', note: '$N_{img}$ is the number of visual tokens, $H$ and $W$ the height and width of the image in pixels, $P$ the side of a patch. The formula holds for a design without merging of neighboring patches.' },
    code: { lang: 'python', src: `# Simplified LLaVA-1.5 7B design
projector = nn.Sequential(
    nn.Linear(1024, 4096), nn.GELU(), nn.Linear(4096, 4096),
)

def build_inputs(image, question_ids):
    patches = vision_encoder(image)           # [576, 1024]
    visual = projector(patches)               # [576, 4096]
    text = llm.embed_tokens(question_ids)     # [seq, 4096]
    return torch.cat([visual, text], dim=0)   # [576 + seq, 4096]

ids = torch.tensor(tokenizer.encode("What is in the photo?"))
inputs = build_inputs(image, ids)
# From here a normal LLM runs: it cannot tell where the vectors came from
answer_ids = llm.generate(inputs_embeds=inputs[None])` },
    analogy: 'Hexagonal architecture. REST, gRPC and Kafka each have an inbound adapter, but each one maps the message to a common domain model, and the core does not know where it came from. The vision encoder with its projector is such an adapter for pixels, and the LLM is the core. They share a weakness too: what the adapter discarded, the core will never see.',
    without: 'The model would work only with what someone had described in words. You would have to put separate OCR and speech recognition services in front of it and put up with the losses.',
  },
  {
    id: 'transformer',
    what: {
      beginner: 'A neural network design in which every word can look at the other words of the text at once and decide which of them matter for its meaning. Then the network makes sense of what it gathered.',
      engineer: 'A 2017 architecture from the paper “Attention Is All You Need”. It consists of identically structured blocks: **self-attention** exchanges information between tokens, and the **FFN** processes each token separately. Both parts have a residual connection and normalization. The tensor shape `[batch, seq, d_model]` does not change from block to block.',
      deep: 'There are three variants: encoder-only (BERT), decoder-only (GPT, Llama) and encoder-decoder (the original, T5). The Transformer is an architecture and is not tied to text: there is ViT in computer vision, DiT in diffusion and Decision Transformer in RL. Modern LLMs have moved away from the original: pre-norm instead of post-norm, RMSNorm, RoPE, SwiGLU, GQA.',
    },
    why: 'Recurrent networks read text sequentially, so they used GPUs poorly and lost links between distant words. During training a Transformer processes all positions in parallel, and one attention step can connect any two tokens.',
    how: {
      beginner: 'It is as if the words sit at a round table. First each one listens to the others and notes down what is useful to it. Then it thinks over the notes on its own. There are dozens of such rounds, and with each one the understanding of the text gets more precise.',
      engineer: 'One block in the pre-norm variant:\n\n- normalization, then self-attention: each token collects a weighted sum of vectors;\n- the result is added to the input (residual);\n- normalization, then FFN: the same small network for every position;\n- another addition to the input.\n\nInformation about order comes in separately, through positional vectors or RoPE.',
      deep: 'Attention computation grows as $O(T^2)$ with length $T$, FFN computation as $O(T)$. So for long contexts FlashAttention (the same math with less data movement in memory), sliding window or sparse attention matter. The FFN holds most of a block’s parameters, and it is the part replaced by Mixture of Experts. State space models such as Mamba have linear cost in length; hybrids such as Jamba combine them with attention.',
    },
    io: { in: 'Token vectors `[batch, seq, d_model]` with position information', out: 'Vectors of the same shape, enriched with context; the output layer then reads them' },
    related: [
      { id: 'self-attention', how: 'the part of a block that exchanges information between tokens' },
      { id: 'ffn', how: 'the part of a block that processes each token separately' },
      { id: 'llm', how: 'the best-known use of the architecture' },
      { id: 'cv', how: 'in Vision Transformer the same architecture reads image patches as tokens' },
      { id: 'diffusion', how: 'in DiT a Transformer is the network that removes noise' },
    ],
    example: 'In the sentence “The animal did not cross the street because it was too tired”, the pronoun “it” could refer to the animal or to the street. Attention can carry the features of the word “animal” into the vector of “it”, relying on “tired”.',
    formula: { tex: "\\begin{aligned} h' &= h + \\text{Attn}\\big(\\text{Norm}(h)\\big) \\\\ h_{out} &= h' + \\text{FFN}\\big(\\text{Norm}(h')\\big) \\end{aligned}", note: "$h$ are the token vectors entering the block, $h'$ the vectors after attention, $h_{out}$ the output of the block. The added terms $h$ and $h'$ are the residual connections." },
    code: { lang: 'python', src: `class Block(nn.Module):
    def __init__(self, d, heads):
        super().__init__()
        self.norm1, self.norm2 = nn.RMSNorm(d), nn.RMSNorm(d)
        self.attn = nn.MultiheadAttention(d, heads, batch_first=True)
        self.ffn = nn.Sequential(
            nn.Linear(d, 4 * d), nn.GELU(), nn.Linear(4 * d, d),
        )

    def forward(self, h, causal_mask):           # h: [batch, seq, d]
        x = self.norm1(h)
        a, _ = self.attn(x, x, x, attn_mask=causal_mask, need_weights=False)
        h = h + a                                # tokens have exchanged data
        return h + self.ffn(self.norm2(h))       # each token separately

# A model is a stack of identically structured blocks with different weights
blocks = nn.ModuleList(Block(d=512, heads=8) for _ in range(6))` },
    analogy: 'A Spark job that alternates two kinds of stages. Attention is like a shuffle: records exchange data with each other. The FFN is a `map`: each record is processed independently, so the stage parallelizes perfectly. There is a difference too: a shuffle brings together records with the same key, while attention computes the keys on the fly, and a match can be partial.',
    without: 'You would have to go back to recurrent networks or take state space models. Classical RNNs parallelize poorly in training, so LLMs of today’s scale would be much more expensive on them.',
  },
  {
    id: 'cv',
    what: {
      beginner: 'An area that teaches computers to understand images and video: find faces in a photo, read a license plate, spot a crack in a part.',
      engineer: 'An applied area of AI. The input is a pixel tensor `[3, H, W]`, and the output depends on the task: a class for classification, boxes for detection, a mask `[H, W]` for segmentation, text for OCR. Methods are either classical (filters, SIFT, HOG + SVM) or based on DL (CNN, Vision Transformer).',
      deep: 'CV is a field of tasks, and it does not fit entirely inside DL: camera calibration, multi-view geometry and simple filters are still often computed without training. Among neural networks, CNNs build in locality and work well on smaller datasets, while ViT shows its strength after large-scale pre-training. A common approach is to take a ready-made encoder (CLIP, DINOv2) and train only a small output layer for the task.',
    },
    why: 'A camera gives millions of numbers, and none of them means anything on its own. CV turns them into facts that ordinary code can work with: coordinates, classes, text.',
    how: {
      beginner: 'A computer sees a picture as a table of brightness values. It slides a small window over it and looks for simple patterns, such as a sharp change from dark to light. Edges combine into shapes, and shapes into objects.',
      engineer: '- **Preprocessing**: resizing, channel normalization.\n- **Backbone**: a CNN or ViT turns pixels into a feature map of lower resolution.\n- **Head**: derives classes, boxes or masks from the feature map.\n- **Postprocessing**: many detectors remove duplicate boxes with NMS.',
      deep: 'A frequent cause of poor results in production is a preprocessing mismatch: OpenCV reads channels as BGR, but the model was trained on RGB; a different resizing algorithm also shifts the distribution. Detection quality is measured by mAP at various IoU thresholds. A new camera, lighting or viewing angle causes a domain shift, so the test set is collected where the system will run. For edge devices the model is quantized and compiled (TensorRT, Core ML).',
    },
    io: { in: 'An image `[3, H, W]` or video frames `[frames, 3, H, W]`', out: 'A class, box coordinates, a pixel mask, recognized text or a feature vector' },
    related: [
      { id: 'dl', how: 'provides most modern methods, although classical CV does without it' },
      { id: 'transformer', how: 'the Vision Transformer architecture, which reads an image as patches' },
      { id: 'diffusion', how: 'creates images, while classical CV tasks analyze them' },
      { id: 'lmm', how: 'combines a visual encoder with a language model' },
      { id: 'supervised', how: 'labeled photos are the typical source for training detectors' },
    ],
    example: 'Three neighboring rows of an image are identical: `10, 10, 200`. The Sobel filter for vertical edges gives $4 \\cdot 200 - 4 \\cdot 10 = 760$. That is a clear edge. On a flat background `10, 10, 10` the response is 0.',
    formula: { tex: 'Y_{i,j} = \\sum_{m=0}^{2} \\sum_{n=0}^{2} K_{m,n} \\cdot X_{i+m,\\; j+n}', note: '$X$ is the image, $K$ a 3×3 filter, $Y$ the feature map. The same filter is applied at every position. In classical CV a person sets the numbers in $K$; in a CNN training picks them.' },
    code: { lang: 'java', src: `// Classical CV without training: the Sobel filter finds vertical edges
static final int[][] K = {{-1, 0, 1}, {-2, 0, 2}, {-1, 0, 1}};

static int[][] edges(int[][] gray) {           // [H][W], brightness 0..255
    int h = gray.length, w = gray[0].length;
    int[][] out = new int[h - 2][w - 2];
    for (int y = 0; y < h - 2; y++)
        for (int x = 0; x < w - 2; x++) {
            int sum = 0;
            for (int i = 0; i < 3; i++)
                for (int j = 0; j < 3; j++)
                    sum += K[i][j] * gray[y + i][x + j];
            out[y][x] = Math.abs(sum);         // a large number = an edge
        }
    return out;
}` },
    analogy: 'An SQL window function: `SUM(v) OVER (ORDER BY ts ROWS BETWEEN 1 PRECEDING AND 1 FOLLOWING)` performs the same computation for every position of the window. A convolution does this in two dimensions and with weights. The layers of a CNN resemble a metrics rollup: minutes roll up into hours, hours into days, and at the top level one point describes a large span.',
    without: 'An image would remain an opaque BLOB to the system. People would do document checks, quality control on the line and search by photo.',
  },
  {
    id: 'nlp',
    what: {
      beginner: 'An area that teaches computers to work with human language: translate, search by meaning, detect the mood of a review, answer questions.',
      engineer: 'An applied area of AI with a set of tasks: text classification, NER (finding names, dates, amounts), translation, summarization, search. The tools vary: regular expressions, TF-IDF and Naive Bayes, models such as BERT, LLMs. So NLP is a field, and an LLM is one of its tools.',
      deep: 'The field has moved from rules to statistics (n-grams, HMM, CRF), then to word vectors (word2vec, 2013), recurrent networks and Transformers. LLMs have replaced many narrow models, but not all. BM25 remains a strong baseline for search, and on a stream of similar texts a small BERT-based classifier is much cheaper than calling a large model.',
    },
    why: 'Much of a company’s knowledge is written as free text: emails, tickets, contracts. To filter, route or search them, you have to turn text into structured data or vectors.',
    how: {
      beginner: 'The text is cut into small pieces, and they are turned into numbers. Words with similar meanings get similar numbers. By comparing them, the program notices that “car” and “automobile” are close.',
      engineer: '- **Normalization and tokenization**: a string becomes a list of tokens.\n- **Representation**: a sparse TF-IDF vector `[vocab]` or dense vectors `[seq, d_model]`.\n- **Model**: a linear classifier, CRF, BERT or LLM.\n- **Output**: a class, a label for each token or new text.',
      deep: 'A language such as Ukrainian has seven cases and many word forms, so the “word = string” approach bloats the vocabulary; lemmatization or subword tokenization helps. Tokenizers trained mostly on English texts split Ukrainian words into more tokens, which means a longer context and a higher price. The metric depends on the task: F1 for NER, nDCG for search, BLEU or COMET for translation. If an LLM acts as the classifier, you need a fixed output schema and your own test set.',
    },
    io: { in: 'A string of text or a collection of documents', out: 'A label, a list of the entities found, a vector or new text' },
    related: [
      { id: 'llm', how: 'a universal modern tool for NLP tasks' },
      { id: 'transformer', how: 'an architecture created for translation, which is an NLP task' },
      { id: 'tokenization', how: 'the first step of almost every pipeline' },
      { id: 'semantic-search', how: 'an applied task: search by meaning' },
      { id: 'ai', how: 'the broader field that NLP belongs to' },
    ],
    example: 'In a corpus of 1000 tickets the word “the” appears in all of them, so its weight is $\\ln\\frac{1001}{1001} = 0$. The word “deadlock” is in only 9 tickets: $\\ln\\frac{1001}{10} \\approx 4{.}6$. It is the one that hints at the topic.',
    formula: { tex: 'w_{t,d} = \\text{tf}_{t,d} \\cdot \\ln\\frac{N + 1}{\\text{df}_t + 1}', note: '$w_{t,d}$ is the weight of word $t$ in document $d$, $\\text{tf}$ the share of that word in the document, $N$ the number of documents, $\\text{df}_t$ the number of them that contain the word. The ones protect against division by zero.' },
    code: { lang: 'java', src: `// Classical NLP without neural networks: the TF-IDF weight of a word
static Map<String, Double> tfIdf(List<String> doc, List<Set<String>> corpus) {
    Map<String, Double> weights = new HashMap<>();
    for (String word : new HashSet<>(doc)) {
        double tf = (double) Collections.frequency(doc, word) / doc.size();
        long df = corpus.stream().filter(d -> d.contains(word)).count();
        double idf = Math.log((corpus.size() + 1.0) / (df + 1.0));
        weights.put(word, tf * idf);      // frequent here, rare overall
    }
    return weights;
}` },
    analogy: 'An Elasticsearch analyzer chain: tokenizer, lowercase, stemmer, then an inverted index and BM25. This is classical NLP that you have probably already run in production. Moving to LLMs is like replacing several narrow services with one universal service: less code and more flexibility, but each request is more expensive, slower and less predictable.',
    without: 'Text would remain a string in a `TEXT` column. You could store it and compare it character by character, but to the system “checkout is broken” and “my payment fails” would have nothing in common.',
  },
  {
    id: 'rl',
    what: {
      beginner: 'Learning by trial and error. The program acts, receives a reward or a penalty and gradually works out which actions pay off. It is like training a dog with treats.',
      engineer: "An ML paradigm in which an agent interacts with an environment: it sees a state $s$, chooses an action $a$ by a policy $\\pi(a \\mid s)$, and receives a reward $r$ and a new state $s'$. The goal is to maximize the total discounted reward. Nobody tells it the right action.",
      deep: 'RL overlaps with DL but is not part of it: tabular Q-learning needs no neural networks, while **Deep RL** (DQN, PPO, SAC) uses them to approximate the policy or the value function. Methods are divided into on-policy and off-policy, model-free and model-based, online and offline. The word “agent” here means whoever chooses actions and does not imply a language model.',
    },
    why: 'In some tasks nobody has labeled the right action, but the result can be scored: a game won, tests passed, energy saved. Also, the consequence of a decision often shows only many steps later.',
    how: {
      beginner: 'At first the program acts almost at random. It remembers successful moves and repeats them more often. From time to time it tries something new, because otherwise it would never learn of a better option.',
      engineer: '- The agent sees a state and picks an action: mostly the best one it knows, sometimes a random one (exploration).\n- The environment returns a reward and the next state.\n- The estimate $Q(s, a)$ or the policy weights are updated.\n- The loop repeats over many episodes, and the value of the reward gradually spreads to earlier steps.',
      deep: 'The main difficulties are sparse reward, high gradient variance and the need for many attempts. **Reward hacking** means that the agent maximizes the reward as written, against your intent. For LLMs people use RLHF with a reward model, as well as training on tasks with automatic checking: DeepSeek-R1 was trained with GRPO and a reward for correct answers. Robots are often trained in a simulator, and the transfer to reality (sim-to-real) is a separate problem.',
    },
    io: { in: 'The current state $s$ and the reward $r$ for the previous action', out: 'The next action $a$; after training, a policy $\\pi$ that chooses actions' },
    related: [
      { id: 'ml', how: 'the broader field: RL is one of its paradigms' },
      { id: 'dl', how: 'in Deep RL a neural network approximates the policy or value' },
      { id: 'rlhf', how: 'RL applied to language models' },
      { id: 'supervised', how: 'the alternative when the right answer is known in advance' },
      { id: 'agent', how: 'has a similar “observe, act, result” loop but usually does not learn while working' },
    ],
    example: 'The last step of an episode gives a reward of 10. Let $\\alpha = 0{.}1$, $\\gamma = 0{.}9$ and the starting estimate be 0. After the first success $Q = 1$, after the second $1 + 0{.}1 \\cdot (10 - 1) = 1{.}9$. The previous step has no reward of its own, but it gets $0{.}1 \\cdot 0{.}9 \\cdot 1{.}9 \\approx 0{.}17$. This is how value moves backwards.',
    formula: { tex: "Q(s,a) \\leftarrow Q(s,a) + \\alpha \\left[ r + \\gamma \\max_{a'} Q(s',a') - Q(s,a) \\right]", note: "$Q(s,a)$ is the estimate of action $a$ in state $s$, $\\alpha$ the learning rate, $r$ the reward, $\\gamma$ the discount on the future, $s'$ the next state, $a'$ the possible actions in it." },
    code: { lang: 'java', src: `// Tabular Q-learning: no neural network at all
final class QLearning {
    private final double[][] q;                  // [state][action]
    private final double alpha = 0.1, gamma = 0.9, epsilon = 0.1;
    private final Random rnd = new Random();

    QLearning(int states, int actions) { q = new double[states][actions]; }

    int act(int s) {
        if (rnd.nextDouble() < epsilon)          // sometimes try at random
            return rnd.nextInt(q[s].length);
        return argMax(q[s]);
    }

    void learn(int s, int a, double reward, int next, boolean done) {
        double future = done ? 0 : gamma * max(q[next]);
        q[s][a] += alpha * (reward + future - q[s][a]);
    }
}` },
    analogy: 'A load balancer that picks an instance by measured latency. It sends a request (action), sees the latency (reward) and updates a moving average. If you send traffic only to the fastest one, nobody will notice that another instance has recovered. So some requests are sent at random. This is the multi-armed bandit, the simplest case of RL. In the full setting an action also changes the state of the system, and the consequences arrive with a delay.',
    without: 'Imitation would remain: a model would repeat human examples but would not search for strategies better than them. LLMs would lose one of the ways to adapt to human ratings and automatic checks.',
  },
  {
    id: 'diffusion',
    what: {
      beginner: 'Models that create a picture from random noise. They have learned to remove “snow” from spoiled photos a little at a time. Repeat this many times, and a new image emerges from pure noise.',
      engineer: 'A family of generative models. During training the data $x_0$ is mixed with Gaussian noise, and a network $\\varepsilon_\\theta(x_t, t, c)$ learns to predict that noise. Generation starts with a noise tensor, which is cleaned gradually. The prompt $c$ enters through cross-attention or a shared token sequence.',
      deep: 'Diffusion is a way of training and generating. The network inside can be a U-Net (Stable Diffusion 1.5) or a Transformer (DiT, Stable Diffusion 3, FLUX.1). Latent diffusion works in the compressed space of a VAE: in Stable Diffusion 1.5, for 512×512 this is `[4, 64, 64]` instead of `[3, 512, 512]`, or 48 times fewer numbers. A related approach, flow matching, learns a velocity field that leads from noise to data. There are diffusion models for text, sound and protein structures too.',
    },
    why: 'Diffusion gives high-quality and diverse images with stable training. GANs, popular before it, were finicky to train and sometimes produced monotonous samples (mode collapse).',
    how: {
      beginner: 'A photo is slowly covered with sand until nothing is visible. The model learns the reverse: it sees a sprinkled photo and guesses where the sand is. Then it gets only sand and a description in words, and it “digs out” a picture.',
      engineer: '- **Training**: a random noise level $t$ is chosen, $x_0$ is noised using the formula, and the network guesses the noise. The loss is the mean squared difference.\n- **Generation**: it starts with $x_T \\sim \\mathcal{N}(0, I)$. At each step the network estimates the noise, and the sampler removes part of it.\n- **Finish**: in latent diffusion the VAE decoder turns the result into pixels.',
      deep: 'The original DDPM took 1000 steps; DDIM and DPM-Solver manage with dozens, and distilled models with one to four. Classifier-free guidance runs the network twice, with and without the prompt, and amplifies the difference: a larger coefficient follows the prompt more closely but reduces diversity. A cache like the KV cache cannot be applied directly here, because the whole tensor changes at every step.',
    },
    io: { in: 'A noise tensor, for example `[4, 64, 64]`, a noise level $t$ and prompt vectors', out: 'A cleaned tensor of the same shape; a decoder turns it into an image `[3, 512, 512]`' },
    related: [
      { id: 'genai', how: 'the broader category this family of models belongs to' },
      { id: 'transformer', how: 'in DiT it is what predicts the noise' },
      { id: 'cv', how: 'works with the same data but mostly analyzes rather than creates' },
      { id: 'autoregressive', how: 'a different way to generate: one token at a time instead of the whole tensor' },
    ],
    example: 'A pixel has the value 0.8. Let $\\bar{\\alpha}_t = 0{.}64$ and the noise $\\varepsilon = -0{.}5$. Then $x_t = 0{.}8 \\cdot 0{.}8 + 0{.}6 \\cdot (-0{.}5) = 0{.}34$. If the network guesses $-0{.}5$ exactly, arithmetic recovers the original value: $(0{.}34 + 0{.}3) / 0{.}8 = 0{.}8$.',
    formula: { tex: 'x_t = \\sqrt{\\bar{\\alpha}_t}\\; x_0 + \\sqrt{1 - \\bar{\\alpha}_t}\\; \\varepsilon, \\quad \\varepsilon \\sim \\mathcal{N}(0, I)', note: '$x_0$ is the clean data, $x_t$ the same data with noise of level $t$, $\\varepsilon$ Gaussian noise, $\\bar{\\alpha}_t$ the share of signal, which falls almost to 0 as $t$ grows.' },
    code: { lang: 'python', src: `def train_loss(model, x0, cond, alpha_bar):
    t = torch.randint(0, len(alpha_bar), (len(x0),))
    a = alpha_bar[t].view(-1, 1, 1, 1)
    noise = torch.randn_like(x0)
    xt = a.sqrt() * x0 + (1 - a).sqrt() * noise   # straight to level t
    return F.mse_loss(model(xt, t, cond), noise)  # the network guesses the noise

@torch.no_grad()
def sample(model, cond, alpha_bar, steps, shape):  # DDIM
    x = torch.randn(shape)                         # pure noise
    for t, prev in zip(steps, steps[1:] + [0]):    # 980, 960, ..., 20
        a, a_prev = alpha_bar[t], alpha_bar[prev]
        eps = model(x, t, cond)
        x0 = (x - (1 - a).sqrt() * eps) / a.sqrt()          # estimate of x0
        x = a_prev.sqrt() * x0 + (1 - a_prev).sqrt() * eps  # less noise
    return x` },
    analogy: 'A reconcile loop in Kubernetes versus an append-only log. An autoregressive LLM appends tokens at the end and never changes what it has written. A diffusion model, like a controller, looks at the whole current state on each iteration and brings it a little closer to the desired one. There is a difference too: a controller has an exact description of the goal in `spec`, while diffusion knows only the condition, so from different noise it arrives at a different result.',
    without: 'Image generation would rely on GANs and autoregressive models. The former are harder to train, and the latter build a picture sequentially, token by token.',
  },
  {
    id: 'agent',
    what: {
      beginner: 'A helper that is given a goal without step-by-step instructions. It decides by itself what to do first, uses tools, looks at the result and carries on until it manages.',
      engineer: 'A program that perceives the state of an environment in a loop and chooses actions to reach a goal. Today the most common implementation is **LLM + tools + loop**: the model returns a function call, the application executes it, and the result is appended to the context. The model chooses the next step.',
      deep: 'The concept is older than LLMs: rational agents from Russell and Norvig’s textbook, BDI architectures, RL agents. For LLM systems it helps to distinguish a **workflow**, where the order of steps is fixed in code, from an **agent**, where the model determines it. An agent is justified when the number and order of steps are unknown in advance. Otherwise a workflow is cheaper, faster and easier to test.',
    },
    why: 'An LLM on its own cannot open a file, run a test or query a database. A loop with tools gives it up-to-date data, the ability to act and a chance to fix its own mistake.',
    how: {
      beginner: 'It is like a repair technician: inspect, guess the cause, try something, see whether it helped. If not, try something else. Stop when everything works or when it is time to ask the owner.',
      engineer: '- The context holds the goal, the rules and JSON schemas of the tools.\n- The LLM returns either text or a tool call with arguments.\n- The application checks permissions, executes the call and adds the result to the messages.\n- The loop continues until a final answer, a step limit or a stop by a person.',
      deep: 'Errors accumulate: if each step is 95% reliable, then 20 independent steps in a row pass without failure only about 36% of the time. So you need intermediate checks, tool errors returned to the context, idempotency and limits. The context grows with every step, and the total volume of input tokens grows roughly quadratically; prompt caching helps in part. Everything a tool returns is untrusted input: prompt injection arrives through it.',
    },
    io: { in: 'The user’s goal, tool descriptions, the history of previous steps', out: 'Actions performed in external systems and a final answer' },
    related: [
      { id: 'llm', how: 'in modern agents, chooses the next step' },
      { id: 'tools', how: 'let the agent read data and act' },
      { id: 'orchestrator', how: 'the code that runs the loop, calls tools and tracks limits' },
      { id: 'agentic', how: 'the broader approach within which agents are built' },
      { id: 'rl', how: 'the older notion of an agent that learns from reward' },
    ],
    example: 'The goal: “Find out why the nightly build failed”. The agent reads the CI log, sees `OutOfMemoryError`, opens the Gradle configuration, increases the heap in its own branch, runs the build and reports the result. Nobody had spelled out this sequence of steps.',
    code: { lang: 'java', src: `// The core of an agent: the model decides, the code executes
String run(String goal) {
    List<Message> messages = new ArrayList<>();
    messages.add(system(RULES));
    messages.add(user(goal));
    for (int step = 0; step < MAX_STEPS; step++) {
        Reply reply = llm.chat(messages, tools.schemas());
        messages.add(reply.asMessage());
        if (reply.toolCalls().isEmpty())
            return reply.text();                  // the model has finished
        for (ToolCall call : reply.toolCalls()) {
            // A tool error is also returned to the model as text
            String result = tools.execute(call.name(), call.arguments());
            messages.add(toolResult(call.id(), result));
        }
    }
    throw new StepLimitExceeded(goal);
}` },
    analogy: 'Camunda without any drawn arrows. A process engine likewise holds state, calls services, counts attempts and waits for a person. But in BPMN the diagram determines the transition after each step, while in an agent the model that read the result does. The requirements for calls are the same: idempotency, timeouts, a log of every step.',
    without: 'An LLM would remain a conversation partner: it would suggest a command but not run it or see the error. A person with a clipboard would take over the role of the loop.',
  },
  {
    id: 'agentic',
    what: {
      beginner: 'An approach in which AI is entrusted with a whole job rather than a single answer. A person decides how much independence to give it: only advise, act with consent or work on its own.',
      engineer: 'A broader approach to building systems in which the model plans steps by itself, uses tools and checks the result. An **agent** is a specific component, while **agentic** is a property of a system and its degree of autonomy. The term has no single strict definition.',
      deep: 'It helps to picture a scale: one LLM call → a chain of calls → routing → a loop with tools → several agents. The further along it, the more decisions the model makes. Cost, latency and variability of results grow together with flexibility. Very different systems are called by this word, so ask concrete questions: which decisions the model makes, what it can do without consent and how to undo the consequences.',
    },
    why: 'Real tasks consist of many steps, and some of them cannot be predicted. A controlled degree of autonomy lets you automate such tasks and keep control over risky actions.',
    how: {
      beginner: 'A new employee is first trusted with simple errands, and each one is checked. As they prove reliable, there are fewer checks. But a manager still signs off on large payments.',
      engineer: '- **Planning**: the model splits the goal into steps.\n- **Action**: tool calls within the granted permissions.\n- **Verification**: tests, schema validation, critique by another model.\n- **Correction**: the plan is updated based on the results.\n- **Limits**: a step and token budget, human consent for risky actions.',
      deep: 'It is better to assign autonomy by the risk of each action: reading logs is allowed, a change in staging is automatic, a write to production needs consent. The whole trajectory is evaluated: whether the goal was reached, how many steps and how much money were spent, whether constraints were respected. Several agents make sense when the subtasks are independent or need separate context. Otherwise coordination can cost more than it gives.',
    },
    io: { in: 'A goal, limits of authority, a budget and a list of tools', out: 'The goal achieved or a stop with an explanation, plus a log of decisions' },
    related: [
      { id: 'agent', how: 'a specific system in which this approach is realized' },
      { id: 'planner', how: 'splits the goal into steps and updates the plan' },
      { id: 'multi-agent', how: 'a variant in which several agents share the work' },
      { id: 'hitl', how: 'determines which actions need human consent' },
      { id: 'guardrails', how: 'technically limit what the system can do on its own' },
    ],
    example: 'Updating a vulnerable library. At the lowest level of autonomy the model recommends a new version. At a middle level it creates a pull request and waits for review. At a high level it merges it itself once the tests are green. The model is the same; only its authority differs.',
    code: { lang: 'java', src: `// The degree of autonomy depends on the risk of the action
enum Autonomy { SUGGEST, ASK_FIRST, ACT }

record Policy(Map<Risk, Autonomy> byRisk, int maxSteps, long maxTokens) {}

Decision authorize(ToolCall call, RunState run, Policy policy) {
    if (run.steps() >= policy.maxSteps() || run.tokens() >= policy.maxTokens())
        return Decision.stop("Budget exhausted");
    // Treat an unknown risk in the strictest way
    var level = policy.byRisk().getOrDefault(riskOf(call), Autonomy.SUGGEST);
    return switch (level) {
        case SUGGEST -> Decision.propose(call);     // only show the intent
        case ASK_FIRST -> Decision.askHuman(call);  // wait for consent
        case ACT -> Decision.execute(call);         // act on its own
    };
}` },
    analogy: 'Continuous Delivery versus Continuous Deployment. The pipeline can be the same in both cases; the difference is whether a manual approval stands before production. A team removes it when it has tests, monitoring and fast rollback. AI autonomy is widened by the same rule: together with the ability to notice and undo a mistake.',
    without: 'A “question and answer” mode would remain: a person starts and checks every step. That is enough for short tasks, while long ones would be limited by the person’s time and attention.',
  },
  {
    id: 'supervised',
    what: {
      beginner: 'Learning from examples that come with ready answers. It is like flashcards: a question on one side and the right answer on the other.',
      engineer: 'An ML paradigm in which each example is a pair $(x, y)$. The model learns to map $x$ to $y$ by minimizing the loss between the prediction and the label. If $y$ is a class, it is classification; if it is a number, regression.',
      deep: 'The model can be anything: logistic regression, gradient boosting, a neural network. Labels set the ceiling on quality: if experts disagree on every tenth example, the difference between 92% and 95% accuracy means little. SFT for LLMs is also supervised learning: the pairs are an instruction and the desired response. Cheaper sources of labels: weak supervision, active learning, labeling by a larger model with human spot checks.',
    },
    why: 'When the right answer is known for past cases, you can extend the pattern you find to new ones: whether a loan will be repaid, what an apartment costs, where to route a ticket. The quality of such a model is easy to measure directly.',
    how: {
      beginner: 'A student is shown a card and answers, and the teacher says at once how far off the answer was. At the end come cards the student has not seen. This shows whether they understood or just memorized.',
      engineer: '- Collect pairs: features `[n, d]` and labels `[n]`.\n- Split them into train, validation and test sets.\n- For each batch: prediction, loss, gradient, weight update.\n- Choose the model and threshold on validation, and evaluate on test once.',
      deep: 'With class imbalance, accuracy is misleading: look at precision, recall and the PR curve, and choose the threshold by the cost of errors. Treat the model output as a probability only after checking calibration. One of the most expensive mistakes is leakage: a feature that appears only after the event gives a great result on test and fails in production. Data with a time dimension is split by date, because a random split peeks into the future.',
    },
    io: { in: 'Labeled pairs: features `[n, d]` and labels `[n]`', out: 'A model that returns a class, a probability or a number for a new $x$' },
    related: [
      { id: 'ml', how: 'the broader field: this is one of its paradigms' },
      { id: 'loss', how: 'measures the distance between the prediction and the label' },
      { id: 'unsupervised', how: 'does without manual labels' },
      { id: 'sft', how: 'the same paradigm applied to LLMs' },
      { id: 'overfitting', how: 'the main risk: the model memorizes examples instead of the pattern' },
    ],
    example: 'There are 10,000 payments, 100 of them fraudulent. A model that always says “all fine” has 99% accuracy and catches no fraudsters at all: recall is 0. That is why you choose the metric before training.',
    formula: { tex: 'L = -\\frac{1}{N} \\sum_{i=1}^{N} \\big[\\, y_i \\ln p_i + (1 - y_i) \\ln(1 - p_i) \\,\\big]', note: 'Cross-entropy for two classes. $y_i$ is the label 0 or 1, $p_i$ the predicted probability of class 1, $N$ the number of examples. A confident mistake is penalized the most.' },
    code: { lang: 'java', src: `// Logistic regression: the label y is 0 or 1
final class SpamClassifier {
    private final double[] w;
    private double b;

    SpamClassifier(int features) { w = new double[features]; }

    double predict(double[] x) {
        double z = b;
        for (int i = 0; i < w.length; i++) z += w[i] * x[i];
        return 1 / (1 + Math.exp(-z));          // probability of spam
    }

    void learn(double[] x, int y, double lr) {
        double error = predict(x) - y;          // cross-entropy derivative w.r.t. z
        for (int i = 0; i < w.length; i++) w[i] -= lr * error * x[i];
        b -= lr * error;
    }
}` },
    analogy: 'TDD in which an optimizer writes the implementation. Labeled pairs are the `given` and `expected`, the loss shows how red the test is, and the parameters are adjusted until it turns green. An implementation that merely memorized the expected values passes the known tests and fails new ones: that is overfitting. So some tests are hidden from it until training ends.',
    without: 'The model would have no reference to compare against. Without labels you can find groups and anomalies, but an “approve or reject” decision needs either answers or a reward.',
  },
  {
    id: 'unsupervised',
    what: {
      beginner: 'A program is given a pile of data without ready answers. It either sorts the data into similar groups by itself or plays a game of “cover a word and guess it”.',
      engineer: 'Two related paradigms without manual labels. **Unsupervised**: finding structure, for example clustering (k-means, DBSCAN) and dimensionality reduction (PCA). **Self-supervised**: the target is taken automatically from the data itself, for example the next token or a hidden fragment.',
      deep: 'Technically, self-supervised learning minimizes an ordinary supervised loss, so some authors treat it separately and others count it as unsupervised. Common objectives: next-token prediction (GPT, Llama), masked modeling (BERT selects 15% of tokens to guess, MAE masks 75% of image patches), contrastive learning (SimCLR). This is how foundation models are usually obtained, which are then adapted to a task with a small number of labels.',
    },
    why: 'Manual labeling is expensive and slow, while unlabeled texts, photos and logs are plentiful. These methods get value from raw data: groups, anomalies, vectors or a pre-trained model.',
    how: {
      beginner: 'Picture a box of buttons without labels: you can sort them by similarity. Now take a book, cover a word with your finger, guess it and check yourself. The answer is already printed, so no teacher is needed.',
      engineer: '- **k-means**: points `[n, d]` are assigned to the nearest of $k$ centers, the centers move to the mean of their points, and the steps repeat.\n- **Next-token**: a sequence `[seq]` is shifted by one element, and every position gets a ready target. Then the usual cross-entropy and backpropagation follow.',
      deep: 'Without labels it is hard to say whether a result is good. Clusters are evaluated by the silhouette score or by their usefulness for a downstream task, and $k$ remains your assumption. k-means is sensitive to feature scale and finds elongated groups poorly. In self-supervised learning, the quality of representations is checked with a linear classifier on frozen features (linear probing); for LLMs people look at perplexity and benchmarks.',
    },
    io: { in: 'Unlabeled data: points `[n, d]` or token sequences `[batch, seq]`', out: 'Group numbers `[n]`, compressed vectors or trained model weights' },
    related: [
      { id: 'pre-training', how: 'the self-supervised stage an LLM starts with' },
      { id: 'supervised', how: 'the opposite case: a person assigns the labels' },
      { id: 'embeddings', how: 'word vectors that emerge during such training' },
      { id: 'data-collection', how: 'supplies raw data that needs no labeling' },
      { id: 'ml', how: 'the broader field both paradigms belong to' },
    ],
    example: 'Let a token be a word. The sentence “Cats sleep on warm windowsills” gives four training pairs without any labeling: “Cats” → “sleep”, “Cats sleep” → “on”, “Cats sleep on” → “warm”, “Cats sleep on warm” → “windowsills”.',
    formula: { tex: 'L = -\\frac{1}{T-1} \\sum_{t=1}^{T-1} \\ln p_{\\theta}\\left(x_{t+1} \\mid x_1, \\dots, x_t\\right)', note: 'The loss for next-token prediction. $T$ is the sequence length, $x_{t+1}$ the true next token, $p_\\theta$ the probability the model gave it. The label is taken from the text itself.' },
    code: { lang: 'python', src: `# Self-supervised: the labels are already in the text itself
ids = torch.tensor(tokenizer.encode(text))
inputs, targets = ids[:-1], ids[1:]              # shift by one token
loss = F.cross_entropy(model(inputs), targets)   # [seq, vocab] and [seq]

# Unsupervised: k-means looks for groups, there is no target at all
def kmeans(x, k, steps=20):                      # x: [n, d]
    centers = x[torch.randperm(len(x))[:k]].clone()
    for _ in range(steps):
        group = torch.cdist(x, centers).argmin(dim=1)   # nearest center
        for j in range(k):
            if (group == j).any():
                centers[j] = x[group == j].mean(dim=0)
    return group, centers` },
    analogy: 'A Kafka topic as a ready-made exercise book. For the prefix up to offset $n$, the right answer already sits at offset $n + 1$, and nobody labeled it by hand: that is self-supervised. Sentry, which collapses thousands of exceptions into a few issues by stack trace similarity, resembles clustering: nobody drew up the list of groups in advance.',
    without: 'You could train only on examples that a person had labeled. Llama 3.1 was trained on more than 15 trillion tokens; labeling that volume by hand is impossible, so LLMs in their current form would not exist.',
  },
  {
    id: 'neuron',
    what: {
      beginner: 'The smallest part of a neural network. It receives a few numbers, weighs them because some matter more than others, adds them up and decides how strong a signal to pass on.',
      engineer: 'A function $y = \\sigma(w \\cdot x + b)$: the dot product of the input and weights `[d]`, a bias and a nonlinearity. The result is a single number. A layer of $m$ neurons is a weight matrix `[m, d]` where each row belongs to one neuron.',
      deep: 'Production code usually has no separate neuron objects: a layer runs as one matrix multiplication. In Llama 3.1 8B the FFN of each layer has an intermediate dimension of 14,336, and these components are what people call neurons. One neuron often responds to several unrelated concepts (polysemanticity), so researchers look for features as directions in activation space, including with sparse autoencoders.',
    },
    why: 'You need a simple operation that is cheap to compute, easy to differentiate and can be repeated millions of times. A weighted sum with a nonlinearity meets all three requirements.',
    how: {
      beginner: 'You are deciding whether to go for a walk. Sunshine makes you keener, rain makes you much less keen, a call from a friend adds a little. If the total outweighs laziness, you go. Training changes how strong each reason is.',
      engineer: "- Each input $x_i$ is multiplied by its weight $w_i$.\n- The products are added up, and the bias $b$ also goes into the sum $z$.\n- The activation turns $z$ into the output $y$.\n- During training, the gradient for weight $w_i$ equals the gradient for $y$ multiplied by $\\sigma'(z) \\cdot x_i$.\n\nThe more the input resembles the template stored in the weights, the larger the sum.",
      deep: 'Geometrically, the equation $w \\cdot x + b = 0$ defines a hyperplane. The sign of $z$ shows which side of it the input lies on, and its magnitude is proportional to the distance. So one neuron with a monotonic activation cannot compute XOR. With ReLU a “dead” neuron is possible: if $z < 0$ for all inputs, the gradient is zero and the weights stop changing. SiLU and GELU reduce this risk. In SwiGLU the output of one linear layer is also multiplied element-wise by the output of another.',
    },
    io: { in: 'A vector `[d]`: features or the outputs of neurons in the previous layer', out: 'One number: the activation of the neuron' },
    related: [
      { id: 'activation', how: 'the last operation of a neuron, which introduces nonlinearity' },
      { id: 'weights-biases', how: 'the numbers a neuron changes during training' },
      { id: 'nn', how: 'consists of thousands and millions of such elements' },
      { id: 'matmul', how: 'computes the sums of all neurons in a layer in one operation' },
      { id: 'ffn', how: 'the part of a Transformer where neurons are most visible' },
    ],
    example: 'Weights $(0{.}5;\\ -1)$, bias $0{.}3$, ReLU activation. For input $(2;\\ 1)$ the sum is $1 - 1 + 0{.}3 = 0{.}3$, and the neuron passes on 0.3. For input $(1;\\ 1)$ the sum is $0{.}5 - 1 + 0{.}3 = -0{.}2$, and the neuron passes on 0.',
    formula: { tex: 'y = \\sigma\\left( \\sum_{i=1}^{d} w_i x_i + b \\right)', note: '$x_i$ are the input numbers, $w_i$ the weights, $b$ the bias, $\\sigma$ the activation function, $d$ the number of inputs, $y$ the output of the neuron.' },
    code: { lang: 'java', src: `// One neuron: forward pass and weight update
final class Neuron {
    private final float[] w;
    private float[] x;
    private float b, z;

    Neuron(float[] weights, float bias) { w = weights; b = bias; }

    float forward(float[] input) {
        x = input;
        z = b;
        for (int i = 0; i < w.length; i++) z += w[i] * x[i];
        return Math.max(0, z);                  // ReLU
    }

    void backward(float gradOut, float lr) {
        float gradZ = z > 0 ? gradOut : 0;      // derivative of ReLU: 1 or 0
        for (int i = 0; i < w.length; i++) w[i] -= lr * gradZ * x[i];
        b -= lr * gradZ;
    }
}` },
    analogy: 'Node scoring in kube-scheduler. Each score plugin gives a node a score, the score is multiplied by the plugin’s weight, and the results are added: the same weighted sum. In Kubernetes the weights are set in `KubeSchedulerConfiguration`, while in a neuron training finds them. The ending differs too: the scheduler takes the node with the largest sum, while a neuron passes its sum through an activation.',
    without: 'Without the weighted sum a network would have no parameters, so there would be nothing to train. The loss of one neuron out of thousands, however, is usually almost unnoticeable: knowledge is distributed across many.',
  },
  {
    id: 'activation',
    what: {
      beginner: 'The rule by which a part of the network decides what to do with the sum it got: pass it on, weaken it or stop it. Thanks to it the network captures dependencies more complex than a straight line.',
      engineer: 'A nonlinear function applied to each element of a tensor after a linear layer; the shape does not change. Common options: ReLU, GELU, SiLU. Without it, any number of consecutive linear layers is equivalent to one.',
      deep: 'Sigmoid and tanh saturate: the derivative of sigmoid never exceeds 0.25, so the product of ten such factors is less than one millionth. ReLU has a derivative of 1 for positive inputs but zero for negative ones. GELU (BERT, GPT-2) and SiLU are smooth and let small negative values through. In Llama the FFN is built on **SwiGLU**, where SiLU sits inside a gated layer. Softmax depends on a whole vector, so it is not an element-wise activation.',
    },
    why: 'A product of matrices is again a matrix: $W_2(W_1 x) = (W_2 W_1)x$. A nonlinearity between layers keeps them from merging, and each new layer really adds expressiveness: you can build curved and complex boundaries between classes.',
    how: {
      beginner: 'Picture a valve on a pipe. When the pressure is too low, the valve is closed. When it is high enough, water flows freely. Thousands of such valves, opened in different ways, create a very complex pattern of streams.',
      engineer: 'For a tensor `[batch, seq, d_ff]`:\n\n- ReLU sets negative elements to zero and leaves the rest unchanged;\n- SiLU multiplies $z$ by $\\text{sigmoid}(z)$, so the transition near zero is smooth;\n- GELU multiplies $z$ by $\\Phi(z)$, the distribution function of the normal law.\n\nOn the backward pass the gradient is multiplied by the derivative of the activation at point $z$.',
      deep: 'The activation itself is cheap compared with matmul, but it affects compatibility: GPT-2 was trained with a tanh approximation of GELU, and the exact version gives slightly different logits. ReLU produces sparse activations, which can be used for speed-ups. The choice of function is mostly empirical. Gated variants add a third matrix, so $d_{ff}$ is often reduced to about two thirds to keep the number of parameters.',
    },
    io: { in: 'A tensor $z$ after a linear layer, of any shape', out: 'A tensor of the same shape, with each element transformed separately' },
    related: [
      { id: 'neuron', how: 'applies the activation to its weighted sum' },
      { id: 'ffn', how: 'the part of a Transformer that contains GELU or SwiGLU' },
      { id: 'backprop', how: 'multiplies the gradient by the derivative of the activation' },
      { id: 'softmax', how: 'also nonlinear, but normalizes a whole vector' },
    ],
    example: 'Input $-1$: ReLU gives 0, GELU about $-0{.}16$, SiLU about $-0{.}27$. Input $1$: 1, 0.84 and 0.73 respectively. For large positive inputs all three almost coincide with $z$ itself.',
    formula: { tex: '\\begin{aligned} \\text{ReLU}(z) &= \\max(0, z) \\\\ \\text{SiLU}(z) &= z \\cdot \\frac{1}{1 + e^{-z}} \\\\ \\text{GELU}(z) &= z \\cdot \\Phi(z) \\end{aligned}', note: '$z$ is the output of a linear layer, $e$ the base of the natural logarithm, $\\Phi(z)$ the probability that a standard normal variable does not exceed $z$.' },
    code: { lang: 'java', src: `static double relu(double z) { return Math.max(0, z); }
static double silu(double z) { return z / (1 + Math.exp(-z)); }

// Approximation of GELU via tanh, as in GPT-2
static double gelu(double z) {
    double inner = Math.sqrt(2 / Math.PI) * (z + 0.044715 * z * z * z);
    return 0.5 * z * (1 + Math.tanh(inner));
}

// Each element is processed separately, the array size does not change
static double[] apply(DoubleUnaryOperator f, double[] z) {
    return Arrays.stream(z).map(f).toArray();
}

// Remove apply, and the two layers become one linear transformation
static double[] mlp(double[] x) {
    double[] hidden = apply(Activations::silu, linear(W1, x, B1));
    return linear(W2, hidden, B2);
}` },
    analogy: 'Squashing Flyway migrations. Two migrations, `x = x*2 + 1` and `x = x*3 + 4`, can be replaced by one: `x = x*6 + 7`. Put `x = GREATEST(x, 0)` between them, and no pair of coefficients can replace this chain any more. Linear layers merge the same way, and an activation gets in their way.',
    without: 'A hundred-layer MLP would become equivalent to a single linear layer. It could not even compute XOR, however many parameters it had.',
  },
];
