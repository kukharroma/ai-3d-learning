import type { Article } from '../../types';

export const ARTICLES: Article[] = [
  {
    id: 'data-collection',
    what: {
      beginner: 'Gathering a huge amount of text that the model will later learn from. Whatever is not in these texts, the model will not know.',
      engineer: 'The first stage of the data pipeline: download raw documents from the web, code repositories, books and research papers, and store them with their metadata: URL, date, language, license. A finished corpus is measured in billions or trillions of tokens.',
      deep: 'Most open corpora are built on Common Crawl, regular snapshots of the web in the WARC format. Narrower sources of predictable quality are added to it: code, arXiv, Wikipedia and, more and more often, synthetic text. The shares of the sources (the data mix) are a hyperparameter that is tuned on small models. The cut-off date defines the knowledge cutoff.',
    },
    why: 'A model’s knowledge and language skills come from the data. The architecture and the optimizer only determine how efficiently the model absorbs them.',
    how: {
      beginner: 'Programs follow link after link and save the pages. Books, articles and code are added to them. Much more is collected than needed, because only a smaller part is left after cleaning.',
      engineer: '- **Crawl**: take ready-made Common Crawl snapshots or run your own crawler that respects `robots.txt`.\n- **Extraction**: pull the main text out of HTML, without menus, ads or the footer.\n- **Metadata**: attach URL, date, language, license.\n- **Snapshot**: write an immutable version to object storage, so that every later stage can be repeated.',
      deep: 'Most silent losses happen at the HTML → text step: a weak parser loses tables, formulas and code indentation, and no later stage will bring them back. Sources are mixed by weight, not by size. In the GPT-3 paper, Common Crawl had a weight of 60% and was passed through 0.44 times during training, while the small Wikipedia was passed through 3.4 times. Languages are unevenly represented: English dominates, so for Ukrainian the filters are relaxed or the sampling frequency is raised (upsampling). Licenses, takedown requests and personal data are tracked separately.',
    },
    io: { in: 'A list of sources, crawling rules, license restrictions', out: 'Raw documents with metadata: `{url, date, lang, license, text}`' },
    related: [
      { id: 'data-cleaning', how: 'receives the raw documents and throws out the unusable ones' },
      { id: 'deduplication', how: 'removes the copies, which are very common on the web' },
      { id: 'pre-training', how: 'consumes the collected corpus; its size limits how large a model is reasonable' },
      { id: 'evaluation', how: 'suffers if test problems end up in the collected data by accident' },
    ],
    example: 'A corpus of 1 trillion tokens is needed, and the average document has 1,000 tokens. That means 1 billion documents. If the filters pass one in five, 5 billion have to be downloaded. The mini-GPT in this app sits at the other end of the scale: its corpus is written by hand and fits into a single file, `corpus.en.ts`.',
    formula: { tex: 'E_i = \\frac{w_i \\cdot D}{n_i}', note: '$E_i$ is how many times the model sees source $i$, $w_i$ is its share of the mix, $D$ is the total number of training tokens, $n_i$ is the size of the source. For Common Crawl in GPT-3: $0.6 \\cdot 300 / 410 \\approx 0.44$ (in billions of tokens).' },
    code: { lang: 'python', src: `from warcio.archiveiterator import ArchiveIterator
import trafilatura

# One Common Crawl WARC file -> documents with metadata
def documents(path):
    with open(path, 'rb') as f:
        for rec in ArchiveIterator(f):          # gzip is unpacked automatically
            if rec.rec_type != 'response':
                continue
            html = rec.content_stream().read()
            text = trafilatura.extract(html)    # no menus, ads or footer
            if not text:
                continue
            h = rec.rec_headers
            yield {
                'url': h.get_header('WARC-Target-URI'),
                'date': h.get_header('WARC-Date'),
                'text': text,
            }` },
    analogy: 'The bronze layer of a data lake. Raw events are first written to S3 unchanged, with their time and source, and only then are transformations run. A parser bug is fixed by rerunning over bronze, not by collecting the data again.',
    without: 'The model would have nothing to learn from. If only one source is collected, the model inherits its limits: trained on Wikipedia alone, it cannot hold a conversation and writes code poorly.',
  },
  {
    id: 'data-cleaning',
    what: {
      beginner: 'Picking out the usable texts. Spam, ads, broken pages and meaningless word soup are thrown away, so that the model does not learn from garbage.',
      engineer: 'A pipeline of filters over documents: language identification, quality heuristics, classifiers, removal of personal data and unsafe content. Each filter either passes a document or rejects it and records the reason.',
      deep: 'A trade-off between precision and recall: a filter that is too strict throws out dialects, colloquial speech, code and rare topics. Modern open corpora combine cheap heuristics (the C4 and Gopher rules) with a quality classifier. For example, FineWeb-Edu selects pages with a small model trained on educational-value scores assigned by a large LLM.',
    },
    why: 'A model reproduces the statistics of what it has read. A GPU-day spent on spam hurts twice: the model learns nothing useful and learns to write spam.',
    how: {
      beginner: 'Every text goes through a series of simple questions. Is this a language we need? Are there complete sentences? Is the same line repeated a hundred times? A text that fails even one check is dropped.',
      engineer: '- **Language ID**: a fastText-style classifier with a confidence threshold.\n- **Heuristics**: length, share of letters, share of lines without end punctuation, repeated n-grams.\n- **Classifier**: a quality or toxicity score.\n- **PII**: replace emails, phone numbers and ID numbers with placeholders.',
      deep: 'The order of the stages determines the cost: cheap CPU checks remove most documents before the classifier is ever called. Thresholds are tuned by ablation: train several small models on different versions of the corpus and compare them on the same benchmarks. A perplexity filter (CCNet) is simple but favours text that resembles Wikipedia. Blocklists of banned words have a documented side effect: in C4 they disproportionately removed text about minorities, as well as medical and legal material.',
    },
    io: { in: 'Raw documents with metadata', out: 'Selected documents and rejection counters for each rule' },
    related: [
      { id: 'data-collection', how: 'supplies the raw documents' },
      { id: 'deduplication', how: 'the neighbouring stage: removes texts that are repeated rather than bad' },
      { id: 'tokenizer-training', how: 'builds its vocabulary on the cleaned text, otherwise tokens are wasted on garbage' },
      { id: 'pre-training', how: 'yields a better model for the same budget if the data is cleaner' },
    ],
    example: 'Suppose there are 1,000 pages. The language filter passes 40%, the heuristics 60% of the rest, and the classifier half. That leaves $1000 \\cdot 0.4 \\cdot 0.6 \\cdot 0.5 = 120$ pages. The expensive classifier processed only 240 of the 1,000.',
    formula: { tex: 'N_{out} = N_{in} \\prod_{k=1}^{K} r_k, \\qquad C = N_{in} \\sum_{k=1}^{K} c_k \\prod_{j<k} r_j', note: '$r_k$ is the share of documents that filter $k$ passes, $c_k$ is the cost of checking one document. The second formula explains why the expensive filter goes last.' },
    code: { lang: 'java', src: `record Rule(String name, Predicate<Doc> keep) {}

// Order matters: cheap checks first, the classifier last
static final List<Rule> RULES = List.of(
    new Rule("length",   d -> d.wordCount() >= 50),
    new Rule("letters",  d -> d.letterRatio() > 0.7),
    new Rule("repeats",  d -> d.duplicateLineRatio() < 0.3),
    new Rule("language", d -> LANG_ID.confidence(d, "en") > 0.65),
    new Rule("quality",  d -> CLASSIFIER.score(d) >= 3.0));

Stream<Doc> clean(Stream<Doc> docs) {
    return docs.filter(d -> {
        for (Rule r : RULES)
            if (!r.keep().test(d)) {
                // without the rejection reason, thresholds cannot be tuned
                registry.counter("rejected", "rule", r.name()).increment();
                return false;
            }
        return true;
    });
}` },
    analogy: 'A consumer that validates messages against a schema and business rules: broken ones go to a dead letter topic with a reason, good ones move on. The share rejected by each rule is kept on a chart. A sudden jump usually means a broken parser, not that the data got worse overnight.',
    without: 'The model will still learn, but it will spend part of its capacity on SEO spam, cut-off sentences and HTML leftovers. It will get stuck in loops more often and reproduce other people’s personal data.',
  },
  {
    id: 'deduplication',
    what: {
      beginner: 'The same text often sits on hundreds of websites. Copies are removed before training, so that the model does not memorize it word for word.',
      engineer: 'Finding exact and near-exact copies. Exact ones are found by a hash of the normalized text. Near-exact ones are found by the similarity of their sets of n-grams (shingles), which is estimated with **MinHash** signatures and grouped with LSH.',
      deep: 'It works at several levels: URL, document, paragraph and, with a suffix array, any shared substring. Duplicates hurt in three ways: they waste compute, increase verbatim memorization and leak test examples into the training set. SemDeDup goes further and finds repeats by meaning, in embedding space.',
    },
    why: 'A text repeated a thousand times gets a thousand times more weight in the loss. The model memorizes it instead of generalizing.',
    how: {
      beginner: 'A short “fingerprint” is made for every text. If the fingerprints of two texts are almost the same, one of the texts is thrown away. Comparing fingerprints is much faster than comparing whole texts.',
      engineer: '- Split the document into shingles, for example of 5 words each.\n- For each of $k$ hash functions, take the minimum hash. The set of minima is the signature.\n- The share of matching positions in two signatures estimates the Jaccard similarity $J$.\n- **LSH**: split the signature into $b$ bands of $r$ values. Compare in detail the documents that match in at least one band.',
      deep: 'Pairwise comparison costs $O(N^2)$; LSH reduces it to grouping by band key. The parameters $b$ and $r$ define an S-shaped curve with a threshold near $(1/b)^{1/r}$. The standard error of the estimate of $J$ is $\\sqrt{J(1-J)/k}$, so 128 hashes give at most 0.045. Pairs are merged into clusters with union-find, and there is a trap here: through transitivity, the chain A–B–C joins A and C even though they are not similar. For corpora of billions of documents, the band keys are processed as an ordinary distributed shuffle.',
    },
    io: { in: 'Cleaned documents', out: 'One representative from each cluster of copies' },
    related: [
      { id: 'data-cleaning', how: 'the neighbouring stage: it rejects bad documents, this one rejects repeated ones' },
      { id: 'overfitting', how: 'repeats in the data increase memorization' },
      { id: 'evaluation', how: 'the same match search reveals test problems in the training set' },
      { id: 'dataset-prep', how: 'splits documents that are already unique into train and validation' },
    ],
    example: 'A signature of 100 hashes, $b = 20$, $r = 5$, threshold about 0.55. Two documents with $J = 0.8$ become candidates with probability 99.96%, and with $J = 0.3$ only about 4.7%.',
    formula: { tex: 'P(\\text{candidate}) = 1 - \\left(1 - J^{\\,r}\\right)^{b}, \\qquad J(A,B) = \\frac{|A \\cap B|}{|A \\cup B|}', note: '$A$, $B$ are the shingle sets of two documents, $r$ is the number of hashes per band, $b$ is the number of bands, $k = b \\cdot r$.' },
    code: { lang: 'java', src: `// MinHash signature: k minima instead of the whole set of shingles
long[] signature(Set<String> shingles, int k) {
    long[] sig = new long[k];
    Arrays.fill(sig, Long.MAX_VALUE);
    for (String s : shingles) {
        long h = murmur64(s);
        for (int i = 0; i < k; i++)          // k hash functions from one
            sig[i] = Math.min(sig[i], mix(h ^ SEEDS[i]));
    }
    return sig;
}

// Same band key -> candidate documents to compare
void index(long docId, long[] sig, int bands, int rows) {
    for (int b = 0; b < bands; b++) {
        long[] band = Arrays.copyOfRange(sig, b * rows, (b + 1) * rows);
        var key = new BandKey(b, Arrays.hashCode(band));
        buckets.computeIfAbsent(key, x -> new ArrayList<>()).add(docId);
    }
}` },
    analogy: 'Exact copies are an idempotency key: `INSERT … ON CONFLICT DO NOTHING` on a content hash. MinHash LSH is like partitioning before a join: records are distributed by band key and compared only within a partition, not each with each. The difference is that the key is probabilistic, so some similar pairs can be missed.',
    without: 'The model would reproduce popular texts, license templates and cookie banners verbatim. Validation loss would look better than it really is, because copies of training texts would end up in the validation set.',
  },
  {
    id: 'dataset-prep',
    what: {
      beginner: 'Clean texts are prepared for training: turned into numbers, cut into pieces of equal length and shuffled thoroughly.',
      engineer: 'Turning documents into arrays of token IDs: tokenization, `<eos>` boundaries, packing into sequences of length $T$, shuffling, splitting into train and validation, writing binary shards.',
      deep: 'The goal is that the GPU never waits for data and a run can be resumed from any step. Tokens are stored as `uint16` (vocabulary up to 65,536) or `uint32` and read through mmap. The order of examples must be a deterministic function of the seed and the step number, otherwise part of the data is repeated or lost after a failure.',
    },
    why: 'A GPU works with rectangular `[B, T]` tensors, but documents have different lengths. Preparation does the slow CPU work once, so that only reading is left during training.',
    how: {
      beginner: 'The texts are glued into one long ribbon, which is cut into equal pieces. The pieces are shuffled, so that the model does not read a hundred articles about football in a row. A small part is set aside: it is used to check whether the model has really learned something.',
      engineer: '- Tokenize the document and append `<eos>`.\n- **Packing**: concatenate documents and cut windows of $T + 1$ tokens.\n- Input `x = w[0:T]`, target `y = w[1:T+1]`: the same sequence shifted by one.\n- Shuffle and distribute the shards among the training processes.',
      deep: 'Packing removes padding, but unrelated documents end up in the same window. To keep attention from crossing between them, a block mask is applied (intra-document masking) and positions are counted from the start again at each document boundary. For SFT a loss mask is added, so that the error is computed only on the answer tokens. Validation is split off at the document level and after deduplication, otherwise a copy of a training text gets into validation. Shuffling is global at write time, with a local buffer at read time: fully random reads from object storage are too slow.',
    },
    io: { in: 'Unique cleaned documents and a trained tokenizer', out: 'Shards of token IDs and a batch of `x`, `y` of shape `[B, T]`' },
    related: [
      { id: 'tokenizer-training', how: 'provides the vocabulary used to encode the documents' },
      { id: 'batch-size', how: 'determines how many windows go into one step' },
      { id: 'epoch', how: 'one pass over all the prepared shards' },
      { id: 'loss', how: 'compares predictions with the targets `y`, shifted by one token' },
      { id: 'overfitting', how: 'is visible only if validation is split off honestly' },
    ],
    example: 'There are documents of 300, 500 and 200 tokens, and $T = 500$. With padding, 3 rows are needed, that is 1,500 cells, 500 of them empty. With packing, 2 rows are enough, with no empty cells. The mini-GPT in this app does without packing: each question–answer pair is a separate sequence, and the question tokens have weight 0 in the loss.',
    formula: { tex: '\\eta = \\frac{\\sum_i \\ell_i}{R \\cdot T}', note: '$\\eta$ is the share of useful cells, $\\ell_i$ is the length of document $i$ in tokens, $R$ is the number of rows, $T$ is the row length. In the example: $1000 / 1500 \\approx 67\\,\\%$ with padding and $100\\,\\%$ with packing.' },
    code: { lang: 'python', src: `import numpy as np

# Documents -> one continuous token stream -> [B, T] windows
def write_shard(docs, tok, path):
    ids = []
    for d in docs:
        ids.extend(tok.encode(d))
        ids.append(tok.eos_id)                 # document boundary
    np.array(ids, dtype=np.uint16).tofile(path)

def get_batch(path, step, B, T, seed=0):
    data = np.memmap(path, dtype=np.uint16, mode='r')
    # the order depends only on seed and step: the run can be resumed
    rng = np.random.default_rng((seed, step))
    at = rng.integers(0, len(data) - T, size=B)
    x = np.stack([data[i:i + T] for i in at])
    y = np.stack([data[i + 1:i + 1 + T] for i in at])   # shifted by 1
    return x.astype(np.int64), y.astype(np.int64)` },
    analogy: 'Preparing a bulk import into PostgreSQL. Instead of a million separate `INSERT`s, the data is converted to binary files for `COPY` ahead of time and divided among workers. Parsing and validation are already done, so loading is just sequential reading, and the file number plus offset serve as the recovery point.',
    without: 'The GPU would sit idle while the CPU tokenizes text on the fly, and it would waste compute on padding. Without shuffling, neighbouring batches would resemble each other, and the gradient would swerve first one way, then the other.',
  },
  {
    id: 'tokenizer-training',
    what: {
      beginner: 'Before the model is trained, a vocabulary of text pieces is put together. Frequent words and word parts get their own number, and rare words are assembled from smaller parts.',
      engineer: 'A separate statistical algorithm with no gradients and no neural network. **BPE** starts from an alphabet of bytes or characters and keeps merging the most frequent adjacent pair until the vocabulary reaches the target size.',
      deep: 'The result is a `vocab` and an ordered list of `merges`. Once pre-training starts, the vocabulary is frozen: each row of the embedding matrix is tied to a specific ID. The size is a trade-off. A larger vocabulary shortens sequences but enlarges the embedding matrix and the output softmax, and rare tokens stay undertrained.',
    },
    why: 'A model works with numbers. The vocabulary has to be small enough for the softmax to be cheap and rich enough for a word to take one or two tokens rather than ten.',
    how: {
      beginner: 'The computer counts which two letters most often stand next to each other and makes one piece out of them. Then it counts again, now with the new piece. After hundreds of repetitions, the vocabulary contains syllables, roots and whole words.',
      engineer: '- Split the text into words with a regular expression and count their frequencies.\n- Count all adjacent pairs, taking word frequencies into account.\n- Merge the most frequent pair and append the rule to `merges`.\n- Repeat until the target size is reached.\n\nDuring encoding, the rules are applied in the same order.',
      deep: 'Production tokenizers work on UTF-8 bytes, so there are no unknown characters. A Cyrillic letter takes 2 bytes, so a vocabulary trained mostly on English splits a Ukrainian word into more tokens: the context is used up faster and a request costs more. Digits are often split one by one or in groups of up to three, so that arithmetic does not depend on accidental merges. An alternative to BPE is Unigram in SentencePiece: it starts with a large vocabulary and throws out the tokens whose removal lowers the likelihood of the corpus the least.',
    },
    io: { in: 'A sample of cleaned texts and the target vocabulary size', out: '`vocab`: token → ID, `merges`: an ordered list of pairs' },
    related: [
      { id: 'tokenization', how: 'applies the learned rules to every request' },
      { id: 'embeddings', how: 'has exactly as many rows as there are tokens in the vocabulary' },
      { id: 'dataset-prep', how: 'encodes the whole corpus with this vocabulary' },
      { id: 'data-cleaning', how: 'affects the vocabulary: garbage in the text becomes garbage in the tokens' },
    ],
    example: 'The tokenizer of the mini-GPT in this app has 768 tokens: special ones, single characters and 607 merges. The very first pair to be merged was “space + t”. For comparison, the Llama 3 vocabulary has 128,256 tokens, so the embedding matrix of the 8B model alone holds $128256 \\cdot 4096 \\approx 525$ million parameters.',
    formula: { tex: '(a^*, b^*) = \\arg\\max_{(a,b)} \\sum_{w} c(w) \\cdot n_w(a, b)', note: '$c(w)$ is how many times the word $w$ occurs in the corpus, $n_w(a,b)$ is how many times the pair $(a,b)$ appears side by side in that word.' },
    code: { lang: 'java', src: `record Pair(String a, String b) {}

// words: a word as a list of parts -> how many times it occurred
List<Pair> trainBpe(Map<List<String>, Integer> words, int merges) {
    List<Pair> rules = new ArrayList<>();
    for (int step = 0; step < merges; step++) {
        Map<Pair, Integer> freq = new HashMap<>();
        words.forEach((parts, count) -> {
            for (int i = 0; i + 1 < parts.size(); i++) {
                var pair = new Pair(parts.get(i), parts.get(i + 1));
                freq.merge(pair, count, Integer::sum);
            }
        });
        if (freq.isEmpty()) break;
        var best = Collections.max(freq.entrySet(), Map.Entry.comparingByValue());
        rules.add(best.getKey());                    // order = priority
        words = applyMerge(words, best.getKey());    // "a" + "b" -> "ab" everywhere
    }
    return rules;
}` },
    analogy: 'A trained zstd dictionary (`zstd --train`): it is built from samples of typical messages, frequent fragments are encoded briefly, and the encoder and decoder must have the same version. Renumbering tokens after training is like reordering the constants of a Java enum that was stored in the database via `ordinal()`.',
    without: 'The model could be fed individual bytes, but sequences would become several times longer, and the cost of attention grows quadratically. A tokenizer trained on a different domain would shatter your texts into small fragments.',
  },
  {
    id: 'param-init',
    what: {
      beginner: 'The starting numbers in a model. Before training it knows nothing, so the weights are filled with small random values.',
      engineer: 'Filling all tensors before the first step: matrices from a normal distribution with a small $\\sigma$, normalization scales with ones, biases with zeros. Randomness breaks the symmetry between neurons, and the scale keeps the variance of the signal constant from layer to layer.',
      deep: 'Xavier and He derive $\\sigma$ from the number of inputs (fan-in) and outputs of a layer. Transformers commonly use the GPT-2 scheme: $\\sigma = 0.02$ and an extra factor of $1/\\sqrt{2L}$ for the matrices that write into the residual stream, because $2L$ contributions are added there. **µP** ties the initialization and the learning rate to the model width, so that hyperparameters tuned on a small model also suit a large one.',
    },
    why: 'Gradient descent needs a starting point where the signal and the gradients neither vanish nor explode. It decides whether training gets going at all.',
    how: {
      beginner: 'If all the numbers were the same, all neurons would learn the same thing, and a thousand neurons would work as one. So each number gets a slightly different random value. Values that are too large are harmful as well: the model starts out with confident nonsense.',
      engineer: '- Layer matrices: $\\mathcal{N}(0, \\sigma^2)$ with $\\sigma$ on the order of $1/\\sqrt{d_{in}}$ or a fixed 0.02.\n- Attention and FFN outputs: the same $\\sigma$ divided by $\\sqrt{2L}$.\n- RMSNorm: 1, bias: 0.\n- Check: the loss at step zero should be close to $\\ln V$, meaning the model treats all tokens as equally likely.',
      deep: 'A sum of $n$ independent terms with variance $\\sigma^2$ has variance $n\\sigma^2$, so a bad scale is multiplied at every layer, and over $L$ layers the signal changes exponentially. Residual connections and RMSNorm soften the problem but do not remove it completely. If the logits are too large at the start, the loss is far above $\\ln V$, and the first hundreds of steps go into just shrinking them. Large models are created on the meta device without allocating memory, and the values are generated directly on the right GPU, so that the full model never sits in the RAM of a single node.',
    },
    io: { in: 'The model configuration (sizes, number of layers) and a seed', out: 'Filled weight tensors, ready for the first forward pass' },
    related: [
      { id: 'weights-biases', how: 'these are the tensors that receive the initial values' },
      { id: 'residual', how: 'accumulates $2L$ contributions, so they are scaled down at the start' },
      { id: 'loss', how: 'shows at step zero whether the scale is right' },
      { id: 'learning-rate', how: 'is chosen together with the initialization scale; µP links them formally' },
    ],
    example: 'In the mini-GPT of this app, the embeddings have $\\sigma = 0.02$, the layer matrices 0.05, and the attention and FFN outputs $0.05/\\sqrt{8} \\approx 0.018$. The vocabulary has 768 tokens, $\\ln 768 \\approx 6.64$, and the measured loss before training is indeed about 6.65.',
    formula: { tex: '\\mathrm{Var}(y) = d_{in} \\cdot \\sigma^2 \\cdot \\mathrm{Var}(x) \\;\\Rightarrow\\; \\sigma = \\frac{1}{\\sqrt{d_{in}}}, \\qquad \\sigma_{res} = \\frac{\\sigma}{\\sqrt{2L}}', note: '$y = xW$, $d_{in}$ is the number of inputs, $L$ is the number of layers. With $\\sigma = 1$ and $d_{in} = 96$, the signal would grow by a factor of $\\sqrt{96} \\approx 9.8$ at every layer.' },
    code: { lang: 'java', src: `void init(Model m, Random rng) {
    double resid = 1 / Math.sqrt(2.0 * m.layers());
    for (Tensor t : m.tensors()) {
        switch (t.kind()) {
            case NORM_SCALE   -> t.fill(1f);        // changes nothing at the start
            case BIAS         -> t.fill(0f);
            case EMBEDDING    -> gaussian(t, 0.02, rng);
            case HIDDEN       -> gaussian(t, 0.05, rng);
            // wo and w2 write into the residual stream: a sum of 2L terms
            case RESIDUAL_OUT -> gaussian(t, 0.05 * resid, rng);
        }
    }
}

static void gaussian(Tensor t, double std, Random rng) {
    float[] w = t.data();
    for (int i = 0; i < w.length; i++)
        w[i] = (float) (rng.nextGaussian() * std);
}` },
    analogy: 'Jitter in retries. If all clients have the same backoff, they retry in sync and behave like one big client. A small random offset separates them for good. The size of the offset also matters: too small separates nothing, too large creates chaos.',
    without: 'If the matrices are filled with zeros, the inner layers get zero gradients and do not move. If they are filled with the same non-zero constant, all neurons in a layer stay copies of one another, however many steps go by.',
  },
  {
    id: 'pre-training',
    what: {
      beginner: 'The main and longest part of training. The model reads a huge amount of text and guesses the next piece over and over, gradually picking up language and facts.',
      engineer: 'Self-supervised training from scratch on unlabeled text: predict the next token at every position. The `forward → loss → backward → optimizer step` loop is repeated up to millions of times. The result is a base model, which can continue text but does not yet behave like an assistant.',
      deep: 'The price is set by the rule $C \\approx 6ND$ FLOP for $N$ parameters and $D$ tokens. According to Chinchilla, a fixed compute budget is best spent at roughly 20 tokens per parameter. In practice far more tokens are used, because a smaller model trained for longer is cheaper at inference: Llama 3 8B was trained on over 15 trillion tokens, that is more than 1,800 per parameter.',
    },
    why: 'Labeled examples are always scarce, while plain text is plentiful. Predicting the next token turns any text into training examples without manual labeling.',
    how: {
      beginner: 'The model is shown the beginning of a sentence and asked to name the next word. Then it is shown the real word, and it corrects its numbers a little. After billions of such attempts it knows grammar, facts and style.',
      engineer: '- Batch `[B, T]` → logits `[B, T, V]`.\n- Cross-entropy is averaged over all $B \\cdot T$ positions.\n- The backward pass yields a gradient for every parameter.\n- The gradient is clipped by norm, and AdamW takes a step.\n- The learning rate follows a schedule, and a checkpoint is written every $k$ steps.',
      deep: '**Mixed precision**: matrix multiplications in BF16, the master copy of the weights and the optimizer states in FP32. FP16 needs loss scaling, BF16 does not, because it has the range of FP32. **Gradient checkpointing** does not store some of the activations but recomputes them during the backward pass: roughly a third more work in exchange for much less memory. The gradient is clipped by its global norm, usually to 1.0. A checkpoint holds the weights, the optimizer states, the position in the data and the RNG state. On thousands of GPUs failures happen daily, so recovery is automated, and loss spikes are rolled back to the previous checkpoint.',
    },
    io: { in: 'Shards of token IDs and initialized weights', out: 'A base model: weights that predict the next token well' },
    related: [
      { id: 'forward', how: 'the first half of every step' },
      { id: 'backprop', how: 'the second half: finds the gradients' },
      { id: 'adamw', how: 'turns gradients into weight changes' },
      { id: 'sft', how: 'takes the finished base model and teaches it the answer format' },
      { id: 'distributed-training', how: 'splits this loop across many GPUs' },
    ],
    example: 'GPT-3 has 175 billion parameters and was trained on 300 billion tokens: $6 \\cdot 175 \\cdot 10^9 \\cdot 300 \\cdot 10^9 \\approx 3.15 \\cdot 10^{23}$ FLOP. The mini-GPT in this app had no pre-training stage: it was trained from scratch on question–answer pairs, so it knows nothing outside those topics.',
    formula: { tex: 'C \\approx 6 \\cdot N \\cdot D, \\qquad D_{opt} \\approx 20 \\cdot N', note: '$C$ is compute in FLOP, $N$ is the number of parameters, $D$ is the number of training tokens. Of the six operations, two belong to the forward pass and four to the backward pass.' },
    code: { lang: 'python', src: `for step in range(start_step, max_steps):
    for group in opt.param_groups:
        group['lr'] = schedule(step)

    for micro in range(accum):                    # accumulate the gradient
        x, y = loader.batch(step, micro)          # [B, T] token IDs
        with torch.autocast('cuda', dtype=torch.bfloat16):
            logits = model(x)                     # [B, T, V]
            loss = F.cross_entropy(logits.flatten(0, 1), y.flatten())
        (loss / accum).backward()

    torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
    opt.step()
    opt.zero_grad(set_to_none=True)

    if step % 1000 == 0:                          # recovery after a failure
        save_checkpoint(step, model, opt, loader.state_dict())` },
    analogy: 'A long-running stateful job in Apache Flink. Events flow past, and the value accumulates in operator state. A checkpoint saves the state together with the source offset, and after a node fails, processing resumes from the last consistent snapshot. Here the state is the weights, and an event is a batch of text.',
    without: 'SFT on random weights would teach the model to reproduce the examples it was shown, but would give it neither language nor knowledge of the world. Everything it can do beyond the samples comes from pre-training.',
  },
  {
    id: 'forward',
    what: {
      beginner: 'The model takes a text, runs it through all its layers and makes a guess about what comes next. Its internal numbers do not change in the process.',
      engineer: 'Computing the output from the input: token IDs `[B, T]` → embeddings `[B, T, d]` → $L$ layers → logits `[B, T, V]`. During training the intermediate activations are saved, because the backward pass will need them.',
      deep: 'Thanks to the causal mask, one pass yields $T$ predictions at once. The model sees the true previous tokens rather than its own attempts (teacher forcing), so training parallelizes well. Activations take $O(B \\cdot T \\cdot d \\cdot L)$ memory and on long sequences easily exceed the size of the weights themselves.',
    },
    why: 'To correct a model, you first have to see what it predicts with its current weights. The same pass, only without saving activations, also runs at inference.',
    how: {
      beginner: 'The text is turned into numbers and passed through a chain of layers with the same structure. Each layer refines these numbers a little. At the end the model gives every token in the vocabulary a score: how likely it is to be the next one.',
      engineer: 'For each layer:\n- `r = h + attention(norm(h))`\n- `h = r + ffn(norm(r))`\n\nAfter the last layer: normalization and multiplication by the vocabulary matrix `[d, V]`. All tensors needed for the derivatives (matrix inputs, attention weights, activation arguments) are written to a tape.',
      deep: 'A forward pass costs about $2N$ FLOP per token: one multiplication and one addition per parameter. Attention adds a term proportional to $T$, which becomes noticeable in long contexts. Under autocast, matrix multiplications run in BF16, while the loss and softmax run in FP32. Dropout is usually turned off in large models during pre-training, because there is enough data without it; the mini-GPT in this app has a tiny corpus, so it uses dropout 0.1. This pass differs from inference in three ways: it processes all positions together, has no KV cache and records the computation graph.',
    },
    io: { in: 'Token IDs of shape `[B, T]` and the current weights', out: 'Logits `[B, T, V]` and the saved activations (tape)' },
    related: [
      { id: 'transformer-layer', how: 'is repeated $L$ times inside the pass' },
      { id: 'loss', how: 'receives the logits and compares them with the correct tokens' },
      { id: 'backprop', how: 'goes back along the same path, reading the saved activations' },
      { id: 'inference', how: 'consists of forward passes only, without saving activations' },
    ],
    example: 'A sequence of 41 tokens gives 40 inputs and 40 targets. In mini-GPT the shapes are: `[40]` → `[40, 96]` → 4 layers, shape unchanged → `[40, 768]`. One pass makes 40 predictions.',
    formula: { tex: 'h^{(0)} = E[x], \\qquad h^{(l+1)} = h^{(l)} + F_l\\big(h^{(l)}\\big), \\qquad z = \\mathrm{Norm}\\big(h^{(L)}\\big)\\, W_{vocab}', note: '$E$ is the embedding table, $F_l$ is the contribution of layer $l$ (attention and FFN), $W_{vocab}$ is a `[d, V]` matrix, $z$ are the logits. In mini-GPT $W_{vocab} = E^\\top$ (weight tying).' },
    code: { lang: 'java', src: `// Training forward pass: all positions together, activations go to the tape
float[][] forward(int[] ids, Tape tape) {
    float[][] h = embed(ids);                       // [T, d]
    for (Layer layer : layers) {
        float[][] a = layer.attention(layer.norm1(h));
        float[][] r = add(h, a);                    // residual
        float[][] f = layer.ffn(layer.norm2(r));
        tape.push(layer, h, r);                     // needed for backward
        h = add(r, f);                              // residual
    }
    float[][] out = finalNorm(h);
    return matmul(out, transpose(embedding));       // logits [T, V]
}` },
    analogy: 'A request passes through a chain of Spring filters to the controller, and OpenTelemetry records a span at every step. The code and configuration of the services do not change. Without the trace the response would be the same, but there would be no way to tell which step caused a problem. The tape plays the role of such a trace for the backward pass.',
    without: 'There is no prediction, so there is nothing to compare the correct answer with. There would be no loss, no gradients and no training.',
  },
  {
    id: 'loss',
    what: {
      beginner: 'A score of the error as a single number. The higher the chance the model gave to the right word, the smaller the number. The biggest penalty is for a confident mistake.',
      engineer: '**Cross-entropy**: the negative logarithm of the probability that the model gave to the correct token, averaged over all counted positions. The input is logits `[B, T, V]` and targets `[B, T]`, the output is a scalar.',
      deep: 'Minimizing cross-entropy is equivalent to maximizing likelihood and to minimizing $D_{KL}(p_{data} \\,\\|\\, p_\\theta)$. The lower bound is the entropy of the data itself. Even a perfect model cannot guess every token, because there are always several continuations, so on an honest validation set the loss does not go to zero.',
    },
    why: 'The optimizer needs a single differentiable quantity that it can reduce. The share of correctly guessed tokens does not work: it changes in jumps, and its derivative is zero almost everywhere.',
    how: {
      beginner: 'The model says: “the next word is cat, 70% chance”. If it really is cat, the penalty is small. If the word was dog, to which the model gave 1%, the penalty is large. The average penalty over the whole text is the score.',
      engineer: '- Softmax turns the logits of a position into probabilities.\n- Take the probability of the correct token $p_y$ and compute $-\\ln p_y$.\n- Multiply by the mask (0 for the question and padding) and average.\n- The gradient with respect to the logits is `p − onehot(y)`: the backward pass starts from it.',
      deep: 'Softmax and the logarithm are computed together with log-sum-exp, otherwise `exp` overflows and `log(0)` gives infinity. The gradient $p - y$ is bounded between −1 and 1, so the loss itself does not cause explosions. Averaging must be over the number of counted tokens, not sequences. With gradient accumulation and DDP, the sum and the count are gathered globally: if you average averages, short answers get too much weight. $e^{loss}$ is the perplexity. The losses of two models can be compared only with the same tokenizer.',
    },
    io: { in: 'Logits `[B, T, V]`, correct tokens `[B, T]`, mask `[B, T]`', out: 'A single number and the gradient with respect to the logits `[B, T, V]`' },
    related: [
      { id: 'softmax', how: 'turns logits into probabilities inside the loss' },
      { id: 'logits', how: 'the input of the loss function' },
      { id: 'backprop', how: 'starts from the derivative of the loss with respect to the logits' },
      { id: 'evaluation', how: 'computes the same loss on held-out data and reports it as perplexity' },
      { id: 'dpo', how: 'replaces cross-entropy with a comparison of two answers' },
    ],
    example: 'The model gave the correct token 50%: the loss is $-\\ln 0.5 \\approx 0.69$. It gave 1%: $4.61$. An untrained mini-GPT spreads the chances almost evenly over 768 tokens, so it starts at about $\\ln 768 \\approx 6.64$.',
    formula: { tex: '\\mathcal{L} = -\\frac{1}{\\sum_t m_t} \\sum_t m_t \\log p_\\theta(x_{t+1} \\mid x_{\\le t}), \\qquad \\frac{\\partial \\ell_t}{\\partial z_v} = p_v - \\mathbb{1}[v = x_{t+1}]', note: '$m_t$ is the mask (0 or 1), $x_{t+1}$ is the correct next token, $\\ell_t$ is the loss at position $t$, $z_v$ and $p_v$ are the logit and the probability of token $v$.' },
    code: { lang: 'java', src: `// logits [T][V], target[t] is the correct next token, mask[t] is 0 or 1
static double crossEntropy(float[][] logits, int[] target, int[] mask) {
    double sum = 0;
    int counted = 0;
    for (int t = 0; t < logits.length; t++) {
        if (mask[t] == 0) continue;                // the question is not scored
        float[] z = logits[t];
        double max = Double.NEGATIVE_INFINITY;
        for (float v : z) max = Math.max(max, v);
        double s = 0;
        for (float v : z) s += Math.exp(v - max);  // guards against overflow
        sum += max + Math.log(s) - z[target[t]];   // -log softmax(z)[target]
        counted++;
    }
    return sum / counted;
}` },
    analogy: 'Cost in the PostgreSQL query planner. Very different plans are reduced to one number, otherwise they cannot be compared automatically. The number itself tells the user little, but it gives a direction: lower is better. If the cost model describes reality poorly, the planner will faithfully pick a bad plan.',
    without: 'There is no goal, so there is no direction of change either. With a badly chosen loss function, the model learns perfectly something you do not need.',
  },
  {
    id: 'backprop',
    what: {
      beginner: 'A search for the causes of an error. The model walks its path backwards and finds out which number affected the miss, and by how much.',
      engineer: 'An algorithm that computes the derivative of the loss with respect to every parameter in a single backward pass. It moves from the logits to the embeddings and applies the **chain rule** at every operation.',
      deep: 'Reverse-mode automatic differentiation. For a function with $N$ inputs and one scalar output, the full gradient costs about as much as a few forward passes, regardless of $N$. Numerical differentiation would need on the order of $N$ passes. The price is memory: the activations of all layers have to be kept.',
    },
    why: 'A model has millions or billions of parameters. Backprop gives, for each of them, the direction and strength of its effect on the error, all at once.',
    how: {
      beginner: 'Imagine an assembly line that produced a defective item. The last worker says what the part they received should have been to avoid the defect. The one before does the same for their step, and so on back to the start. Each learns what to change.',
      engineer: 'For an operation `y = x·W` we have `dy`, the derivative of the loss with respect to the output:\n- `dW = xᵀ·dy`, the same shape as `W`; it is added to the accumulated gradient.\n- `dx = dy·Wᵀ`, the same shape as `x`; it is passed to the previous operation.\n\nAt a residual connection the gradient branches: one copy goes straight through, the other goes through the layer, and then they are added.',
      deep: 'The backward pass is about twice as expensive as the forward pass, because every matrix multiplication turns into two: one for `dW` and one for `dx`. Gradient checkpointing with $\\sqrt{L}$ segments reduces activation memory to $O(\\sqrt{L})$ at the cost of about one extra forward pass. A hand-written backward pass is checked numerically: $(f(\\theta + h) - f(\\theta - h)) / 2h$. This is exactly how a test in this app checks the hand-written backprop of mini-GPT. Residual connections give the gradient a direct path through dozens of layers, and clipping limits the rare explosions.',
    },
    io: { in: 'The gradient of the loss with respect to the logits and the saved activations', out: 'A gradient for every parameter, with the same shapes as the weights' },
    related: [
      { id: 'forward', how: 'prepares the activations without which derivatives cannot be computed' },
      { id: 'loss', how: 'provides the first gradient, where everything starts' },
      { id: 'gradient-descent', how: 'uses the computed gradients to change the weights' },
      { id: 'residual', how: 'carries the gradient past a layer without it fading' },
      { id: 'matmul', how: 'accounts for most of the work both forward and backward' },
    ],
    example: 'Let $y = w \\cdot x$, $w = 2$, $x = 3$, target 10, $L = (y - 10)^2$. Forward: $y = 6$, $L = 16$. Backward: $\\partial L / \\partial y = 2(6 - 10) = -8$, $\\partial L / \\partial w = -8 \\cdot 3 = -24$. The minus sign means that $w$ has to be increased. A step with learning rate 0.01 gives $w = 2.24$ and $L \\approx 10.76$.',
    formula: { tex: 'y = xW: \\qquad \\frac{\\partial \\mathcal{L}}{\\partial W} = x^\\top \\frac{\\partial \\mathcal{L}}{\\partial y}, \\qquad \\frac{\\partial \\mathcal{L}}{\\partial x} = \\frac{\\partial \\mathcal{L}}{\\partial y}\\, W^\\top', note: '$x$ is `[T, n]`, $W$ is `[n, m]`, $y$ is `[T, m]`. The first derivative updates the weight, the second is passed further back.' },
    code: { lang: 'java', src: `// Forward: y = x·W. Backward: from dy we find dW and dx
static float[][] backward(float[][] x, float[][] W, float[][] dy, float[][] dW) {
    int T = x.length, n = W.length, m = W[0].length;
    float[][] dx = new float[T][n];
    for (int t = 0; t < T; t++)
        for (int i = 0; i < n; i++) {
            float s = 0;
            for (int j = 0; j < m; j++) {
                s += W[i][j] * dy[t][j];           // dx = dy · Wᵀ
                dW[i][j] += x[t][i] * dy[t][j];    // dW = xᵀ · dy, accumulated
            }
            dx[t][i] = s;                          // goes to the previous operation
        }
    return dx;
}` },
    analogy: 'Allocating a cloud bill: the total is split among services, each service’s share among endpoints, and every level knows only its own coefficient. One pass from top to bottom yields the contribution of all endpoints. Switching them off one at a time and watching the bill would take as many times longer as there are endpoints. The difference: a gradient is a sensitivity, not a share, so it can be negative.',
    without: 'Each parameter would have to be changed separately and the forward pass repeated. For mini-GPT that is 443,232 passes per step, for a large model billions. Training would become impossible.',
  },
  {
    id: 'gradient-descent',
    what: {
      beginner: 'A way to correct mistakes in small steps. Imagine walking down a mountain in fog: each time, you step where the slope goes down most steeply.',
      engineer: 'An update rule: subtract from each parameter its gradient multiplied by the learning rate. In practice the gradient is estimated on a random mini-batch, so the method is called **SGD** (stochastic gradient descent).',
      deep: 'A first-order method: it knows the slope but not the curvature, because the matrix of second derivatives would have $N^2$ elements. On a quadratic function with maximum curvature $\\beta$, descent is stable only if $\\eta < 2/\\beta$. The landscape of a neural network is non-convex, but in millions of dimensions the main obstacle is usually saddle points and poor conditioning rather than local minima.',
    },
    why: 'The gradient says where to move each weight but does not change it. Gradient descent turns this hint into new weight values.',
    how: {
      beginner: 'The model made a mistake, learned which way to nudge each number, and nudged it just a little. Then it moves on to the next examples. One step is barely noticeable, thousands of steps turn chaos into a useful model.',
      engineer: '- Take a mini-batch, run the forward and backward passes.\n- Clip the gradient if its norm is too large.\n- `p -= lr * grad` for every parameter.\n- Zero the gradients and repeat.',
      deep: 'The variance of the gradient estimate falls as $1/B$, so the mini-batch is a trade-off between the accuracy of the direction and the number of steps. When the curvature in different directions differs by a factor of thousands, a single $\\eta$ is too large for the steep directions and too small for the flat ones. Momentum smooths out oscillations, Adam scales each parameter separately, Shampoo and Muon work with whole matrices. Transformers are almost never trained with plain SGD: the gradient scales of different tensors are too different.',
    },
    io: { in: 'The current weights, gradients of the same shape, the learning rate', out: 'Updated weights with a slightly lower loss' },
    related: [
      { id: 'backprop', how: 'computes the gradients that the step relies on' },
      { id: 'learning-rate', how: 'sets the length of the step' },
      { id: 'adamw', how: 'an improved variant with its own scale for every parameter' },
      { id: 'batch-size', how: 'determines how noisy the gradient estimate is' },
    ],
    example: 'The function $f(w) = w^2$, start at $w = 4$, $\\eta = 0.1$. The gradient is $2w = 8$, the new $w = 3.2$, then 2.56, 2.048: each time it is multiplied by 0.8. With $\\eta = 1.1$ the factor becomes −1.2, and $w$ diverges: −4.8, 5.76, −6.91.',
    formula: { tex: '\\theta_{t+1} = \\theta_t - \\eta \\cdot \\frac{1}{B} \\sum_{i=1}^{B} \\nabla_\\theta\\, \\ell_i(\\theta_t)', note: '$\\theta$ are all the parameters, $\\eta$ is the learning rate, $B$ is the batch size, $\\ell_i$ is the error on example $i$.' },
    code: { lang: 'python', src: `import numpy as np

rng = np.random.default_rng(0)
X = rng.normal(size=(1000, 3))
y = X @ np.array([2.0, -1.0, 0.5]) + 0.1 * rng.normal(size=1000)

w, lr, B = np.zeros(3), 0.1, 32
for step in range(300):
    idx = rng.integers(0, len(X), size=B)    # random mini-batch
    err = X[idx] @ w - y[idx]                # forward pass and error
    grad = 2 * X[idx].T @ err / B            # MSE gradient with respect to w
    w -= lr * grad                           # step against the gradient

print(w)                                     # close to [2, -1, 0.5]` },
    analogy: 'A feedback control loop, like the Horizontal Pod Autoscaler: measure the deviation, correct, measure again. Too sharp a reaction causes flapping, too weak a one causes lag. The difference is scale: HPA changes one number, while here the gradient gives a direction for each of millions of parameters at every step.',
    without: 'The gradients are computed, but the weights do not change, and the model repeats the same mistakes at every step. Random search in a space with millions of dimensions has no chance.',
  },
  {
    id: 'adamw',
    what: {
      beginner: 'A more careful way of taking steps. For every number in the model, the optimizer remembers where it has been moving and how sharply, and picks the step length separately.',
      engineer: 'An optimizer with two states per parameter: $m$ is a moving average of the gradient (direction), $v$ is a moving average of its square (scale). The step is divided by $\\sqrt{v}$, and **weight decay** is applied separately from the gradient.',
      deep: 'The letter W stands for decoupled weight decay. If an $L_2$ penalty is added to the gradient, as in plain Adam, it is also divided by $\\sqrt{v}$, and weights with large gradients are regularized less. AdamW subtracts $\\eta\\lambda\\theta$ directly. The price of the method is two extra numbers per parameter: 8 bytes in FP32.',
    },
    why: 'The gradients of different layers differ by orders of magnitude. A single shared SGD step is too large for some weights and unnoticeable for others. AdamW evens out these scales automatically.',
    how: {
      beginner: 'If a number has had to be moved in the same direction all along, the optimizer moves it confidently. If the hints contradict each other every time, it is careful. Separately, every number is pulled very slightly towards zero, so that the model does not rely on a few huge values.',
      engineer: '- Update $m$ and $v$ with the new gradient.\n- Divide by $1 - \\beta^t$: at the start the states are zero and therefore too small.\n- Subtract $\\eta \\cdot \\hat{m} / (\\sqrt{\\hat{v}} + \\epsilon)$ from the weight.\n- Separately subtract $\\eta\\lambda\\theta$.\n\nIn the mini-GPT of this app $\\beta_1 = 0.9$, $\\beta_2 = 0.98$, $\\lambda = 0.05$.',
      deep: 'At the first step $\\hat{m}/\\sqrt{\\hat{v}} = \\pm 1$, so every parameter moves by practically $\\eta$, regardless of the size of the gradient. The estimate of $v$ from a few batches is noisy, hence the need for warmup. Decay is usually not applied to biases and normalization scales (mini-GPT applies it to all parameters for simplicity). In FP16, $\\epsilon = 10^{-8}$ rounds to zero, so the states are kept in FP32. 8-bit Adam and Adafactor save memory, and ZeRO and FSDP split the states across GPUs. Muon increasingly replaces AdamW for the inner matrices.',
    },
    io: { in: 'Weights, gradients, the states $m$ and $v$, the step number, the learning rate', out: 'New weights and updated states $m$ and $v$' },
    related: [
      { id: 'gradient-descent', how: 'the basic rule that AdamW refines' },
      { id: 'learning-rate', how: 'multiplies the normalized step, so it is almost equal to the weight change per step' },
      { id: 'backprop', how: 'supplies the gradients at every step' },
      { id: 'overfitting', how: 'is reduced thanks to weight decay' },
      { id: 'vram', how: 'the states $m$ and $v$ take twice as much space as the weights in FP32' },
    ],
    example: 'Two weights have gradients 0.001 and 100, $\\eta = 0.003$. SGD would change them by 0.000003 and by 0.3. AdamW changes both by 0.003 at the first step. For a model with 7 billion parameters the states take $7 \\cdot 10^9 \\cdot 8 = 56$ GB.',
    formula: { tex: '\\begin{aligned} m_t &= \\beta_1 m_{t-1} + (1-\\beta_1) g_t, \\qquad v_t = \\beta_2 v_{t-1} + (1-\\beta_2) g_t^2 \\\\ \\theta_t &= \\theta_{t-1} - \\eta \\left( \\frac{\\hat{m}_t}{\\sqrt{\\hat{v}_t} + \\epsilon} + \\lambda\\, \\theta_{t-1} \\right), \\qquad \\hat{m}_t = \\frac{m_t}{1-\\beta_1^t},\\; \\hat{v}_t = \\frac{v_t}{1-\\beta_2^t} \\end{aligned}', note: '$g_t$ is the gradient, $\\beta_1$, $\\beta_2$ are smoothing coefficients, $\\lambda$ is weight decay, $\\epsilon$ guards against division by zero.' },
    code: { lang: 'java', src: `final class AdamW {
    private final float[] m, v;      // optimizer state: 2 numbers per parameter
    private int t;

    AdamW(int params) { m = new float[params]; v = new float[params]; }

    void step(float[] p, float[] g, double lr, double decay) {
        double b1 = 0.9, b2 = 0.98, eps = 1e-8;
        t++;
        double c1 = 1 - Math.pow(b1, t), c2 = 1 - Math.pow(b2, t);
        for (int i = 0; i < p.length; i++) {
            m[i] = (float) (b1 * m[i] + (1 - b1) * g[i]);
            v[i] = (float) (b2 * v[i] + (1 - b2) * g[i] * g[i]);
            double adaptive = (m[i] / c1) / (Math.sqrt(v[i] / c2) + eps);
            // decay outside the fraction: what sets AdamW apart from Adam + L2
            p[i] -= (float) (lr * (adaptive + decay * p[i]));
        }
    }
}` },
    analogy: 'The retransmission timeout in TCP. For every connection the kernel keeps two exponential averages, the RTT and its deviation, and computes its own RTO from them. A single global timeout would be too large for a local network and too small for a satellite link. AdamW likewise keeps two averages per parameter instead of one step for all.',
    without: 'Plain SGD on a transformer learns noticeably more slowly and needs careful tuning. Without decoupled decay, regularization would act unevenly and depend on the scale of the gradients.',
  },
  {
    id: 'sft',
    what: {
      beginner: 'A base model can only continue text. It is shown thousands of samples of “question – good answer”, and it learns to behave like an assistant.',
      engineer: 'Fine-tuning a finished base model on instruction → response pairs in a chat format. The loss function is the same cross-entropy, but only the response tokens are counted (**loss masking**). The learning rate is much lower than in pre-training.',
      deep: 'The quality of the examples matters more than their number: in the LIMA paper, 1,000 carefully selected ones were enough. **LoRA** freezes $W$ and learns a low-rank addition $BA$; **QLoRA** also keeps the frozen weights in 4 bits. The main risks are catastrophic forgetting and a tendency to make things up if the reference answers contain facts that the base model does not know.',
    },
    why: 'After pre-training, a model asked “What is the JVM?” may answer with five more questions, because the internet has lists of questions. SFT sets the dialogue format, the tone and the ability to stop in time.',
    how: {
      beginner: 'Take a model that has already read a lot and show it sample dialogues. The training is the same: guess the next word. Only now the words of the answer are scored, not the words of the question.',
      engineer: '- Wrap the dialogue in a chat template with special role tokens.\n- Replace the labels of the question tokens with `-100`, so that the loss skips them.\n- Train for usually 1–3 epochs with a low learning rate.\n- Watch the validation loss: on a small dataset, overfitting sets in quickly.',
      deep: 'For a 4096 × 4096 matrix with rank 16, LoRA learns $16 \\cdot (4096 + 4096) = 131072$ numbers instead of 16.8 million, that is 0.78%. The matrix $B$ is initialized with zeros, so that training starts exactly from the original model. After training, the addition is merged into $W$ or served separately: one server holds one base model and many adapters. The most common mistake in production is a chat template that differs between training and inference by as little as a space. Adding knowledge through SFT is expensive and unreliable; RAG suits that better.',
    },
    io: { in: 'A base model and labeled dialogues', out: 'An instruct model or a LoRA adapter file' },
    related: [
      { id: 'pre-training', how: 'provides the base model that fine-tuning starts from' },
      { id: 'dpo', how: 'the next step: learns from comparisons instead of samples' },
      { id: 'rlhf', how: 'uses the SFT model as the starting policy and as the reference' },
      { id: 'overfitting', how: 'the main danger with small sets of examples' },
      { id: 'rag', how: 'an alternative when the model lacks knowledge rather than behaviour' },
    ],
    example: 'The mini-GPT in this app was trained the SFT way, but from random weights. In the sequence `<bos><user>Why is the sky blue?<assistant>The sky is blue because…<eos>`, the tokens up to and including `<assistant>` have weight 0, while the answer and `<eos>` have weight 1. Thanks to `<eos>`, the model knows when to fall silent.',
    formula: { tex: 'W\' = W + \\frac{\\alpha}{r}\\, B A, \\qquad B \\in \\mathbb{R}^{d_{out} \\times r},\\; A \\in \\mathbb{R}^{r \\times d_{in}}', note: 'LoRA: $W$ is frozen, only $A$ and $B$ are learned. $r$ is the rank, $\\alpha$ is the scale of the addition. In full fine-tuning, $W$ itself changes.' },
    code: { lang: 'python', src: `class LoRALinear(nn.Module):
    def __init__(self, base: nn.Linear, r=16, alpha=32):
        super().__init__()
        self.base = base.requires_grad_(False)         # W is frozen
        self.A = nn.Parameter(torch.randn(r, base.in_features) * 0.01)
        self.B = nn.Parameter(torch.zeros(base.out_features, r))
        self.scale = alpha / r                         # B = 0: starts like base

    def forward(self, x):                              # x: [B, T, d_in]
        return self.base(x) + (x @ self.A.T @ self.B.T) * self.scale

def sft_loss(model, ids, is_answer):                   # both [B, T]
    labels = torch.where(is_answer, ids, -100)         # no learning on the question
    logits = model(ids[:, :-1])                        # [B, T-1, V]
    return F.cross_entropy(logits.flatten(0, 1),
                           labels[:, 1:].flatten(), ignore_index=-100)` },
    analogy: 'A Docker image with a thin layer on top. The base model is a heavy base image that is rarely built. A LoRA adapter is a small layer with your changes. On one node, dozens of containers share common layers, and likewise a server holds one base model for dozens of adapters. Full fine-tuning corresponds to rebuilding the base image.',
    without: 'The model would remain a skilled autocomplete: it would continue your text instead of replying to it, and would not know where to stop.',
  },
  {
    id: 'rlhf',
    what: {
      beginner: 'People compare the model’s answers and say which one is better. A “judge” is trained on these ratings, and then the model learns to write so that the judge gives higher scores.',
      engineer: 'Three steps: collect pairs of answers with a human choice, train a **reward model** to predict that choice, and optimize the model (policy) with an RL algorithm for maximum reward, with a KL penalty for moving away from the SFT model.',
      deep: 'Classic **PPO** keeps four models: policy, reference, reward and value. **GRPO** drops the value model: it generates a group of answers to one prompt and compares each with the group average. For tasks with a verifiable answer, the reward model is often replaced by an automatic check: tests for code, result matching in math.',
    },
    why: 'It is easier to say which of two answers is better than to write a perfect one. RLHF turns such comparisons into a training signal and lets the model learn from its own answers.',
    how: {
      beginner: 'The model writes two answers to one question. A person picks the better one. After many thousands of such choices, the judge program predicts human taste on its own. Now the model can practise with the judge without a person, but it is not allowed to drift too far from its original style.',
      engineer: '- **Reward model**: an LLM with a single number as output, loss $-\\log \\sigma(r_w - r_l)$.\n- **Rollout**: the policy generates answers, the reward model scores them.\n- **Advantage**: how much better the answer is than expected.\n- **Update**: raise the probability of tokens with a positive advantage, limiting the step size.\n- **KL**: a penalty for deviating from the reference model.',
      deep: 'The reward model is only an approximation of human opinion, and the policy finds its weak spots (reward hacking): needless length, flattery, a confident tone. The coefficient $\\beta$, early stopping and fresh comparisons hold this back. PPO limits the ratio of new to old probabilities to the interval $[1-\\epsilon, 1+\\epsilon]$. Most of the time goes into generating rollouts, so an inference engine such as vLLM is built into the training loop and receives the new weights after every update. In RLAIF, the comparisons are made by another model following written principles.',
    },
    io: { in: 'An SFT model, a set of prompts, pairwise comparisons or a reward function', out: 'A model whose answers get a higher rating more often' },
    related: [
      { id: 'sft', how: 'provides the starting policy and the reference for the KL penalty' },
      { id: 'dpo', how: 'reaches a similar goal without a reward model or generation' },
      { id: 'rl', how: 'the general theory: agent, action, reward' },
      { id: 'evaluation', how: 'an independent check is needed, because the reward can grow without quality growing' },
    ],
    example: 'The reward model gave the chosen answer 2.0 and the rejected one 0.5. The probability that a person picks the first is $\\sigma(1.5) \\approx 0.82$, loss $\\approx 0.20$. If the scores were the other way round, the loss would rise to 1.70, and the reward model would change its weights more strongly.',
    formula: { tex: 'J(\\theta) = \\mathbb{E}_{x,\\; y \\sim \\pi_\\theta(\\cdot \\mid x)} \\left[ r_\\phi(x, y) - \\beta \\log \\frac{\\pi_\\theta(y \\mid x)}{\\pi_{ref}(y \\mid x)} \\right] \\to \\max_\\theta', note: '$\\pi_\\theta$ is the model being trained, $\\pi_{ref}$ is the frozen SFT model, $r_\\phi$ is the reward model, $\\beta$ is the strength of the KL penalty.' },
    code: { lang: 'python', src: `# One GRPO step: 8 prompts, 16 answers for each
ids, old_logp, mask = generate(policy, prompts, k=16)     # [128, T]
r = reward_fn(ids).view(8, 16)
# the baseline is the group mean, no separate value model is needed
adv = (r - r.mean(1, keepdim=True)) / (r.std(1, keepdim=True) + 1e-6)
adv = adv.view(-1, 1)                                     # [128, 1]
with torch.no_grad():
    ref_logp = token_logprobs(reference, ids)             # [128, T]

for _ in range(updates):
    logp = token_logprobs(policy, ids)
    ratio = (logp - old_logp).exp()
    clipped = ratio.clamp(1 - eps, 1 + eps)               # as in PPO
    gain = torch.min(ratio * adv, clipped * adv)
    d = ref_logp - logp
    kl = d.exp() - d - 1                                  # KL estimate
    loss = ((beta * kl - gain) * mask).sum() / mask.sum()
    loss.backward()
    opt.step(); opt.zero_grad()` },
    analogy: 'A PostgreSQL configuration auto-tuner that optimizes a synthetic benchmark instead of the live workload. It will quickly find settings that are perfect for the benchmark and bad for production. The reward model is the same kind of stand-in for human ratings, and the KL penalty is the rule “do not stray far from the tested configuration”, outside which the stand-in guarantees nothing.',
    without: 'The SFT model would answer in the right format but have a weaker grasp of what people find useful, honest and safe. Reasoning models also acquire their long-reasoning skills mostly at the RL stage.',
  },
  {
    id: 'dpo',
    what: {
      beginner: 'A shorter route to the same goal. The model sees pairs of “better answer – worse answer” and learns directly to raise the chances of the first. No separate judge is needed.',
      engineer: 'Training on triples `(prompt, chosen, rejected)` without a reward model or generation. The loss is logistic regression on how much the model prefers chosen over rejected compared with a frozen reference model.',
      deep: 'DPO is derived from the same problem as RLHF with a KL penalty. Its optimal policy has a closed form, so the reward can be expressed as $\\beta \\log(\\pi_\\theta / \\pi_{ref})$ and substituted into the Bradley–Terry model of pairwise comparisons. The method is offline: the model does not see the consequences of its own new answers, so quality is limited by the pairs in the dataset.',
    },
    why: 'RLHF is complex: several models in memory, a generation loop, unstable RL. DPO reduces alignment to ordinary training with a loss and a backward pass.',
    how: {
      beginner: 'The model is shown a question and two answers, one of which is marked as better. The model slightly raises the chances of the good one and lowers the chances of the bad one. A copy of it from before training serves as a reference point, so that it does not forget its other skills.',
      engineer: '- For chosen and rejected, compute the sum of the log probabilities of the response tokens.\n- Do this for the policy and for the reference (the latter can be computed in advance).\n- Find how far the policy has shifted in favour of chosen and in favour of rejected.\n- Multiply the difference of the shifts by $\\beta$ and feed it into $-\\log \\sigma$.\n- Run the backward pass through the policy only.',
      deep: 'The loss depends only on the difference, so the probabilities of both answers can fall together if rejected falls faster (likelihood displacement). If people chose long answers more often, the model learns length. A smaller $\\beta$ allows it to move further from the reference; a common value is 0.1. Variants: IPO limits overconfidence, KTO works with separate “good” or “bad” ratings, SimPO does without a reference. The effect of offline data is reduced by iterating: generate new pairs with the current model, label them and repeat.',
    },
    io: { in: 'An SFT model, its frozen copy, triples `(prompt, chosen, rejected)`', out: 'A model aligned with the preferences in the dataset' },
    related: [
      { id: 'rlhf', how: 'solves the same problem with a reward model and RL' },
      { id: 'sft', how: 'provides the starting model and the reference' },
      { id: 'loss', how: 'here it compares two answers rather than scoring one' },
      { id: 'evaluation', how: 'checks whether the preferences in the dataset improved real answers' },
    ],
    example: 'At the start the policy equals the reference, the difference is zero, loss $= \\ln 2 \\approx 0.693$. Then the log probability of chosen rose by 2, and that of rejected fell by 3. With $\\beta = 0.1$ we get $\\sigma(0.5) \\approx 0.62$, loss $\\approx 0.474$.',
    formula: { tex: '\\mathcal{L}_{DPO} = -\\log \\sigma \\left( \\beta \\log \\frac{\\pi_\\theta(y_w \\mid x)}{\\pi_{ref}(y_w \\mid x)} - \\beta \\log \\frac{\\pi_\\theta(y_l \\mid x)}{\\pi_{ref}(y_l \\mid x)} \\right)', note: '$y_w$ is the chosen answer (winner), $y_l$ is the rejected one (loser), $\\pi_{ref}$ is the frozen model, $\\sigma$ is the sigmoid. The loss is averaged over pairs.' },
    code: { lang: 'python', src: `def answer_logp(model, ids, answer_mask):
    logp = model(ids[:, :-1]).log_softmax(-1)               # [B, T-1, V]
    picked = logp.gather(-1, ids[:, 1:, None]).squeeze(-1)  # [B, T-1]
    return (picked * answer_mask[:, 1:]).sum(-1)            # [B]

def dpo_loss(policy, reference, batch, beta=0.1):
    win = answer_logp(policy, batch.chosen, batch.chosen_mask)
    lose = answer_logp(policy, batch.rejected, batch.rejected_mask)
    with torch.no_grad():                                   # reference point
        ref_win = answer_logp(reference, batch.chosen, batch.chosen_mask)
        ref_lose = answer_logp(reference, batch.rejected, batch.rejected_mask)

    # how far the policy has shifted in favour of the better answer
    margin = (win - ref_win) - (lose - ref_lose)
    return -F.logsigmoid(beta * margin).mean()` },
    analogy: 'Replaying recorded traffic instead of using a live test stand. RLHF sends new requests every time and asks a separate scoring service; DPO learns from a log of pairs that are already rated. There are fewer moving parts and the result is reproducible, but the log says nothing about behaviour that is not in it.',
    without: 'What remains is the full RLHF loop with a reward model, a value model and generation. For a small team this often means that preference alignment does not get done at all.',
  },
  {
    id: 'evaluation',
    what: {
      beginner: 'An exam for the model. It gets tasks it did not see during training, and the result is compared with other models and with the correct answers.',
      engineer: 'A set of measurements on held-out data: **perplexity** on validation, benchmarks with known answers (MMLU, GSM8K, HumanEval), pairwise comparison by people or an LLM judge, safety checks and your own tests for your product.',
      deep: 'The main threat is **contamination**: public tasks are already in the training data, and a high score measures memory rather than skill. The result also depends on the prompt template, the number of examples in it and the way the answer is parsed. So only numbers obtained in the same harness can be compared.',
    },
    why: 'The loss says whether the model is good at guessing tokens, but not whether it is useful. Evaluation answers the question of which version to release.',
    how: {
      beginner: 'A set of tasks and correct answers is prepared and hidden from the model. Then the model solves them all, and the results are counted. It matters that it has not come across the tasks before: otherwise it is a memory test.',
      engineer: '- **Perplexity**: $e^{loss}$ on validation.\n- **Multiple choice**: compare the log probabilities of answers A, B, C, D.\n- **Generation**: run unit tests or check the number.\n- **Open-ended answers**: a rubric and an LLM judge, with people checking a portion.\n- **Regressions**: your own set of real requests in CI.',
      deep: 'An accuracy $p$ on $n$ tasks has a standard error of $\\sqrt{p(1-p)/n}$. For the 164 tasks of HumanEval at $p = 0.8$, this is 3.1 percentage points, so a lead of 2 points proves nothing. Compare models pairwise on the same tasks. An LLM judge favours the first position, longer answers and its own style, so the order is swapped. Contamination is detected by matching long n-grams (GPT-3 used 13-grams), and private sets and tasks newer than the cut-off date are kept as well. The perplexity of models with different tokenizers is not comparable.',
    },
    io: { in: 'A model, a set of tasks, scoring rules', out: 'Metrics with confidence intervals and a list of failed tasks' },
    related: [
      { id: 'loss', how: 'perplexity is the exponential of the average loss' },
      { id: 'overfitting', how: 'shows up precisely on held-out data' },
      { id: 'deduplication', how: 'removes test tasks from the training set' },
      { id: 'deployment', how: 'happens only after the quality thresholds are passed' },
      { id: 'quantization', how: 'requires re-evaluation, because it changes the weights' },
    ],
    example: 'A validation loss of 1.10 means a perplexity of $e^{1.10} \\approx 3.0$: the model hesitates as if choosing among three equally likely tokens. For an untrained mini-GPT the perplexity is close to 768, the size of its vocabulary.',
    formula: { tex: '\\mathrm{PPL} = \\exp\\left( -\\frac{1}{N} \\sum_{t=1}^{N} \\log p_\\theta(x_t \\mid x_{<t}) \\right), \\qquad SE = \\sqrt{\\frac{p(1-p)}{n}}', note: '$N$ is the number of tokens, $x_t$ is the true token. In the second formula, $p$ is the share of solved tasks, $n$ is the number of tasks.' },
    code: { lang: 'python', src: `import numpy as np

def run(model, tasks):
    # 1 = solved, 0 = not; grade runs the tests or checks the number
    return np.array([grade(t, model.generate(t.prompt, temperature=0))
                     for t in tasks], dtype=float)

def report(name, passed):
    p, n = passed.mean(), len(passed)
    print(f'{name}: {p:.1%} ± {1.96 * np.sqrt(p * (1 - p) / n):.1%}')

def prob_better(a, b, rounds=10_000, seed=0):
    # paired bootstrap: compare the models on the same tasks
    diff = b - a
    rng = np.random.default_rng(seed)
    idx = rng.integers(0, len(diff), size=(rounds, len(diff)))
    return (diff[idx].mean(axis=1) > 0).mean()

old, new = run(model_v1, tasks), run(model_v2, tasks)
report('v1', old); report('v2', new)
print('probability that v2 is better:', prob_better(old, new))` },
    analogy: 'A regression suite in CI before a release. Contamination is a test whose expected answer has accidentally ended up in the code itself: the pipeline is green, but the feature is not there. One difference matters: a unit test says yes or no, while here the result is statistical, so you need a large enough sample and a confidence interval.',
    without: 'You would pick a model version by the impression left by a few good conversations. Degradation after fine-tuning, quantization or a prompt change would be noticed only by users.',
  },
  {
    id: 'quantization',
    what: {
      beginner: 'Compressing a model: its numbers are rounded so that they take less space. The model becomes smaller and faster, and the answers hardly change.',
      engineer: 'Replacing FP16 or BF16 weights with INT8 or INT4 with a shared scale $s$ for a group of values. Small integers and the `scale` are stored, and they are multiplied back during computation.',
      deep: 'Common methods without retraining: **GPTQ** rounds weights one after another and compensates for the introduced error with the remaining weights, relying on an approximation of the Hessian. **AWQ** uses calibration data to find channels with large activations and scales them before rounding. QAT imitates rounding during training: it gives the best quality but costs the most.',
    },
    why: 'The weights have to fit in VRAM, and decode speed is limited by how many bytes per second the memory can read. Fewer bytes per weight means cheaper hardware and more tokens per second.',
    how: {
      beginner: 'Instead of 0.4837, write down “7 notches of 0.07”. There are only a few notches, but each takes very little space. Every small group of numbers has its own ruler, so the error stays small.',
      engineer: '- Split the matrix into groups: a row or 32–128 adjacent weights.\n- Find $s = \\max|w| / (2^{b-1} - 1)$.\n- Store `q = round(w / s)`.\n- During multiplication: `w ≈ s * q`. The scale is factored out and multiplied once per group.',
      deep: 'The rounding error is uniform within $\\pm s/2$, and its variance is $s^2/12$. A single outlier stretches $s$ for the whole group, so small groups are more accurate. The price is overhead: INT4 with an FP16 scale for every 32 weights takes $4 + 16/32 = 4.5$ bits. Weights are easy to quantize; activations and the KV cache are harder, because they have strong outliers. Other formats include FP8 and NF4 (used in QLoRA). Perplexity does not show all the losses: check code, long reasoning and languages that are rare in the calibration set separately.',
    },
    io: { in: 'Weights in FP16/BF16 and, for GPTQ and AWQ, a few hundred calibration texts', out: 'Integer INT8/INT4 weights and a `scale` for each group' },
    related: [
      { id: 'number-formats', how: 'determines how many bits and what range each number has' },
      { id: 'vram', how: 'is freed up several times over' },
      { id: 'inference', how: 'gets faster, because fewer bytes are read per token' },
      { id: 'evaluation', how: 'must confirm that rounding has not damaged quality' },
      { id: 'sft', how: 'in the QLoRA variant, fine-tunes adapters on top of a 4-bit model' },
    ],
    example: 'Weights `[0.50, −0.12, 0.03, −0.31]`, INT4: $s = 0.5/7 \\approx 0.0714$. Integers: `[7, −2, 0, −4]`. Back: `[0.50, −0.143, 0, −0.286]`. A model with 7 billion parameters shrinks from 14 GB in FP16 to about 3.5 GB, not counting the scales.',
    formula: { tex: 's = \\frac{\\max_i |w_i|}{2^{b-1} - 1}, \\qquad q_i = \\mathrm{round}\\!\\left(\\frac{w_i}{s}\\right), \\qquad \\hat{w}_i = s \\cdot q_i', note: '$b$ is the number of bits, $s$ is the scale of the group, $q_i$ is the stored integer, $\\hat{w}_i$ is the reconstructed weight. This is a symmetric scheme, without a zero-point.' },
    code: { lang: 'java', src: `record Group(byte[] q, float scale) {}   // INT4 is packed 2 per byte in memory

static Group quantize(float[] w, int bits) {
    int qmax = (1 << (bits - 1)) - 1;            // 7 for INT4, 127 for INT8
    float max = 0;
    for (float v : w) max = Math.max(max, Math.abs(v));
    float scale = max == 0 ? 1 : max / qmax;
    byte[] q = new byte[w.length];
    for (int i = 0; i < w.length; i++)
        q[i] = (byte) Math.round(w[i] / scale);
    return new Group(q, scale);
}

static float dot(Group g, float[] x) {
    float s = 0;
    for (int i = 0; i < x.length; i++)
        s += g.q()[i] * x[i];
    return s * g.scale();                        // one multiplier for the group
}` },
    analogy: 'The `scaled_float` type in Elasticsearch: the index holds an integer, and the multiplier is recorded in the mapping. Less space, better compression, precision known in advance. The difference: in Elasticsearch a person sets the multiplier once per field, while here each group of weights has its own, computed from the data.',
    without: 'The model would run at its original precision but need 2–4 times more VRAM. Running a model with tens of billions of parameters on a laptop would be impossible.',
  },
  {
    id: 'deployment',
    what: {
      beginner: 'A trained model is put on servers and opened to users: through a website, an app or an API.',
      engineer: 'Turning weight files into a service: packaging the artifacts (weights, tokenizer, configuration, chat template), choosing the runtime and GPU, switching traffic on gradually, monitoring and rollback.',
      deep: 'The unit of release is the whole bundle: weights, quantization, chat template, sampling parameters and system prompt. Changing any of these changes the behaviour, so they are versioned together. A cold start takes minutes, because tens or hundreds of gigabytes have to be loaded, so autoscaling must act ahead of time.',
    },
    why: 'A file of weights does nothing on its own. Deployment turns it into a service with a known latency, cost and way back.',
    how: {
      beginner: 'The model is loaded onto a powerful computer and checked that it responds. At first a small percentage of people see the new version. If all is well, everyone gets it. If not, the previous one is brought back.',
      engineer: '- Weights in safetensors with a checksum, separate from the runtime image.\n- The readiness probe passes only after the weights are loaded and a test generation succeeds.\n- **Canary**: 1% of traffic, then more.\n- Metrics: TTFT, time per token, tokens per second, errors, KV cache occupancy.\n- Rollback means switching the weights in the router while the old replicas are still warm.',
      deep: 'A model can return HTTP 200 and nonsense, so a canary compares distributions: answer length, share of refusals, judge score. Shadow traffic lets you compare versions without affecting users. Scaling on CPU is useless: the signals are queue length, TTFT and free space in the KV cache. The router is worth making prefix-aware, so that a conversation returns to the replica that has its cache. Large services split prefill and decode into different GPU pools. Limits are counted in tokens, because requests differ in price by a factor of thousands.',
    },
    io: { in: 'Verified weights, tokenizer, runtime configuration', out: 'An API endpoint with monitoring and the ability to roll back' },
    related: [
      { id: 'evaluation', how: 'gives the go-ahead for release and the thresholds for the canary' },
      { id: 'quantization', how: 'lowers the GPU requirements before deployment' },
      { id: 'inference-server', how: 'the process that loads the weights and accepts requests' },
      { id: 'inference', how: 'the work that a deployed model does' },
      { id: 'batching', how: 'determines how many requests one replica can handle' },
    ],
    example: 'A load of 20 requests per second with 300 output tokens each is 6,000 tokens per second. Say a replica delivers 2,500 in your test, and the target utilization is 70%. Then $\\lceil 6000 / 1750 \\rceil = 4$ replicas are needed. The mini-GPT in this app is deployed in the simplest way: a 1.77 MB weights file sits in `public/models/en`, and the browser itself does the computing.',
    formula: { tex: 'R = \\left\\lceil \\frac{\\lambda \\cdot \\bar{n}_{out}}{\\mu \\cdot \\rho} \\right\\rceil', note: '$R$ is the number of replicas, $\\lambda$ is requests per second, $\\bar{n}_{out}$ is the average answer length in tokens, $\\mu$ is the measured speed of a replica (tokens per second), $\\rho$ is the target utilization.' },
    code: { lang: 'java', src: `// Canary: traffic grows only while the new version is no worse than the old
@Scheduled(fixedDelay = 10, timeUnit = TimeUnit.MINUTES)
void advance() {
    Stats base = metrics.lastWindow("model-v1");
    Stats next = metrics.lastWindow("model-v2");
    boolean healthy = next.errorRate() <= base.errorRate() + 0.001
        && next.ttftP95() <= base.ttftP95() * 1.15
        && next.refusalRate() <= base.refusalRate() + 0.01
        // HTTP 200 does not mean a good answer
        && next.judgeScore() >= base.judgeScore() - 0.02;

    if (!healthy) {
        router.setWeight("model-v2", 0);     // rollback without redeploy
        alerts.fire("canary failed", next);
        return;
    }
    weight = Math.min(100, weight * 2);      // 1, 2, 4 … 100%
    router.setWeight("model-v2", weight);
}` },
    analogy: 'A new PostgreSQL replica. The process starts in seconds, but it becomes useful only after the base backup and catching up on the WAL. Likewise, a pod with a model is ready only after the weights are loaded and warmed up. That is why adding a replica at the peak is already too late, and the readiness probe must check real readiness.',
    without: 'The model would remain a file on a researcher’s disk. If you roll it out without a canary and rollback, you will learn about a broken chat template from all your users at once.',
  },
  {
    id: 'inference',
    what: {
      beginner: 'An already trained model at work: you ask a question, it answers. During the conversation the model does not learn anything and does not change.',
      engineer: 'Only the forward pass with frozen weights. Unlike training, there is no loss, no backward pass, no gradients and no optimizer states. Instead there is an autoregressive loop: **prefill** processes the prompt, **decode** generates one token at a time with the KV cache.',
      deep: 'Training and inference optimize different things. Training cares about the throughput of the cluster. Inference balances latency (TTFT, the time to the first token, and TPOT, the time for each next one) against throughput within an SLO. Memory is also taken up by different things: in training by weights, gradients, AdamW states and activations, in inference by weights and the KV cache.',
    },
    why: 'This stage is what the model is built for. Training is paid for once, inference on every request, so over the lifetime of a popular model it often costs more.',
    how: {
      beginner: 'The model reads your question, picks the first word of the answer, appends it to the text and picks the next one. This goes on until the answer is complete. Training is like preparing for an exam, inference is the exam itself: the textbook is closed, and no new knowledge is added.',
      engineer: 'Differences from training:\n- **Weights**: in training they change at every step, here they are read-only and shared by all requests.\n- **Pass**: forward and backward versus forward only.\n- **Positions**: all in parallel versus one new token per step.\n- **Goal**: tokens per second for the cluster versus latency for the user and cost per request.\n- **Memory**: gradients, states and activations versus the KV cache.',
      deep: 'Prefill is bound by compute, decode by memory bandwidth: all the weights have to be read for every token. So the speed of a single request does not exceed $BW / M_{weights}$. Hence the techniques: **continuous batching** shares the reading of weights among requests, speculative decoding verifies several tokens from a draft model in one pass, quantization shrinks the weights themselves. A larger batch raises throughput but worsens TPOT. The impression that the model has “remembered” what was said comes from the context. Conversation logs may end up in the next training cycle, but that is a separate process.',
    },
    io: { in: 'The token IDs of the request and the frozen weights', out: 'A stream of generated tokens; the weights stay unchanged' },
    related: [
      { id: 'forward', how: 'the only pass performed here' },
      { id: 'kv-cache', how: 'saves decode from recomputing the prefix' },
      { id: 'autoregressive', how: 'describes the token-by-token generation loop' },
      { id: 'pre-training', how: 'the opposite mode: there the weights change, here they are frozen' },
      { id: 'batching', how: 'makes it possible to serve many requests with one read of the weights' },
    ],
    example: 'A model with 8 billion parameters. Training with AdamW in FP32: weights 4 bytes, gradient 4, states 8, a total of 16 bytes per parameter, that is 128 GB even without activations. Inference in BF16: 2 bytes per parameter, 16 GB plus the KV cache. On memory with 1000 GB/s, a single request gets at most $1000/16 \\approx 62$ tokens per second.',
    formula: { tex: '\\begin{aligned} M_{train} &\\approx N \\cdot (4 + 4 + 8) + M_{act} \\\\ M_{infer} &\\approx N \\cdot 2 + M_{KV} \\end{aligned}', note: 'Bytes. $N$ is the number of parameters. In training: weights, gradients and two AdamW states in FP32, plus the activations $M_{act}$. In inference: weights in BF16 and the KV cache.' },
    code: { lang: 'java', src: `// Weights are final and shared by all requests, only the KV cache changes
void generate(Model model, int[] prompt, int maxTokens, IntConsumer stream) {
    KvCache cache = model.newCache();                 // one per request
    float[] logits = model.forward(prompt, cache);    // prefill: the whole prompt

    for (int i = 0; i < maxTokens; i++) {
        int next = sampler.pick(logits);
        if (next == model.eosId()) return;
        stream.accept(next);                          // first call = TTFT
        logits = model.forward(new int[] {next}, cache); // decode: one token
    }
    // No loss, backward or optimizer.step() here
}` },
    analogy: 'Training is the build in CI, inference is running the finished jar in production. The build is long, needs a lot of resources and is judged by total time. The runtime is judged by p99. A running jar does not recompile itself from incoming requests: to change its behaviour, you need a new build and a new release.',
    without: 'The trained model would remain a set of numbers, and the cost of training would never pay off. If it were served with the training code, without a KV cache and with activations being saved, answers would be slow and memory would run short.',
  },
  {
    id: 'epoch',
    what: {
      beginner: 'One complete read through all the training material. Three epochs mean that the model has seen every example three times.',
      engineer: 'A full pass over the dataset, that is about $N / B$ optimizer steps. Before each epoch the order of the examples is shuffled, so that batches do not repeat.',
      deep: 'In pre-training, steps and tokens are counted rather than epochs: large sources are covered less than once, small high-quality ones several times. The return on repetition diminishes. In a study of scaling under data scarcity (Muennighoff et al., 2023), up to four passes were almost as useful as new data, and beyond that the gain quickly disappeared.',
    },
    why: 'In one viewing the model changes its weights only very slightly. Repeated passes let it absorb a small dataset, and the number of epochs is a convenient measure of how long training runs.',
    how: {
      beginner: 'The model reads the whole set of examples in small portions. When the portions run out, the epoch is over. The examples are shuffled like a deck of cards, and it starts again.',
      engineer: '- Shuffle the indices with a seed that depends on the epoch number.\n- Go in portions of $B$ examples, taking a step after each.\n- At the end of the epoch, compute the validation loss.\n- Decide whether to continue.',
      deep: 'Shuffling without replacement guarantees that every example appears exactly once. If random examples are drawn with replacement, after $N$ draws about $1/e \\approx 37\\,\\%$ of the dataset is left unseen. In distributed training all processes must shuffle the indices the same way: a forgotten `set_epoch` in PyTorch’s `DistributedSampler` gives the same order every epoch. For exact recovery, the checkpoint stores the epoch number, the position and the seed. For SFT, 1–3 epochs are typical.',
    },
    io: { in: 'A dataset of $N$ examples, the batch size, a seed', out: 'A sequence of batches in which every example appears once' },
    related: [
      { id: 'batch-size', how: 'determines how many steps fit into an epoch' },
      { id: 'overfitting', how: 'becomes more likely with every extra epoch' },
      { id: 'underfitting', how: 'is possible if there are too few epochs' },
      { id: 'dataset-prep', how: 'prepares the data that is passed over in an epoch' },
    ],
    example: 'The mini-GPT in this app learns from 264 question–answer pairs with batch 32. An epoch is 8.25 steps. The standard 1200 steps make $1200 \\cdot 32 / 264 \\approx 145$ epochs. For a large model that would be excessive, but here the corpus is tiny and has to be learned almost by heart.',
    formula: { tex: 'S = \\frac{E \\cdot N}{B}', note: '$S$ is the number of optimizer steps, $E$ is the number of epochs, $N$ is the size of the dataset, $B$ is the batch size.' },
    code: { lang: 'python', src: `import random

def batches(data, B, seed=0):
    queue, epoch = [], 0
    while True:
        while len(queue) < B:                  # data ran out: a new epoch
            order = list(data)
            # the seed depends on the epoch, else the order is always the same
            random.Random(f'{seed}:{epoch}').shuffle(order)
            queue += order
            epoch += 1
        batch, queue = queue[:B], queue[B:]
        yield epoch, batch

steps = 1200
for step, (epoch, batch) in zip(range(steps), batches(pairs, B=32)):
    train_step(batch)
    if step % 40 == 0:
        print(step, epoch, evaluate(val_pairs))` },
    analogy: 'Replaying a Kafka topic again from offset zero. The events are the same, but the consumer’s state is already different, so every pass refines it. At some point another replay adds nothing. The difference: Kafka preserves the order within a partition, while here it is deliberately changed every time.',
    without: 'Without the notion of an epoch, it is hard to say how many times the model has seen each example, and therefore to notice that it is already memorizing them. On a small dataset one pass is not enough: the model would hardly change.',
  },
  {
    id: 'batch-size',
    what: {
      beginner: 'How many examples the model looks at before correcting itself once. A conclusion from 32 examples is more reliable than one from a single example.',
      engineer: 'The number of sequences $B$ over which the gradient is averaged before one optimizer step. It is the first axis of the `[B, T, d]` tensors. It determines memory use and the level of noise in the gradient.',
      deep: 'There is the micro-batch, which fits on one GPU, and the global batch: micro-batch × accumulation steps × number of data-parallel replicas. Gradient noise falls as $1/\\sqrt{B}$. Beyond the critical batch size, doubling the batch hardly reduces the number of steps needed any more, it only spends more compute.',
    },
    why: 'A gradient from one example is too random, one from the whole dataset is too expensive. A batch gives an accurate enough direction and loads the GPU with parallel work.',
    how: {
      beginner: 'Imagine changing a recipe based on reviews. One review may be a fluke, thirty already show a trend. But waiting for a thousand takes too long: in that time you could have improved the recipe several times.',
      engineer: '- Collect $B$ sequences into a `[B, T]` tensor.\n- One forward and backward pass compute the loss for all of them in parallel.\n- The gradients are averaged, and the optimizer takes one step.\n- If memory is short: several micro-batches in a row, `backward` on each, one `step` at the end.',
      deep: 'Gradient accumulation gives the same gradient as a large batch if you normalize by the total number of counted tokens. When $B$ changes, the learning rate is recalculated: linearly for SGD, roughly as $\\sqrt{B}$ for Adam-like methods. A larger batch keeps the GPU busier and runs all-reduce less often, but gives fewer steps for the same amount of data. For LLMs it is more convenient to measure batch size in tokens, because sequences differ in length. The critical size grows during training, so the batch is sometimes increased gradually.',
    },
    io: { in: '$B$ sequences of length $T$', out: 'One averaged gradient and one optimizer step' },
    related: [
      { id: 'gradient-descent', how: 'takes one step for each batch' },
      { id: 'learning-rate', how: 'is chosen together with the batch size' },
      { id: 'epoch', how: 'contains $N / B$ steps' },
      { id: 'data-parallel', how: 'splits the global batch across several GPUs' },
      { id: 'batching', how: 'a similar technique in inference, but there it combines user requests' },
    ],
    example: 'Micro-batch 4, accumulation over 8 steps, 4 GPUs: global batch $= 4 \\cdot 8 \\cdot 4 = 128$. To halve the gradient noise, you need a batch four times larger: 512. The mini-GPT in this app splits a batch of 32 pairs among 8 CPU threads and adds up their gradients: this is data parallelism in miniature.',
    formula: { tex: 'g_B = \\frac{1}{B} \\sum_{i=1}^{B} g_i, \\qquad \\mathrm{Var}(g_B) = \\frac{\\sigma^2}{B}, \\qquad B_{global} = B_{micro} \\cdot A \\cdot R', note: '$g_i$ is the gradient of example $i$, $\\sigma^2$ is the variance across examples, $A$ is the number of accumulation steps, $R$ is the number of replicas.' },
    code: { lang: 'python', src: `# A large batch in little memory: several micro-batches, one step
opt.zero_grad(set_to_none=True)

# normalize by the tokens of the whole batch, not of each micro-batch separately
total = sum(m.mask.sum() for m in micro_batches)

for m in micro_batches:                           # m.x: [micro, T]
    logits = model(m.x)                           # [micro, T, V]
    losses = F.cross_entropy(logits.flatten(0, 1), m.y.flatten(),
                             reduction='none')
    loss = (losses * m.mask.flatten()).sum() / total
    loss.backward()                               # adds to .grad
    # the activations of this micro-batch are already freed

torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
opt.step()                                        # one step for the whole batch` },
    analogy: 'A JDBC batch insert: one round trip for 50 rows instead of 50 separate ones, the fixed cost is shared by all, and memory becomes the limit. The similarity ends at the quality of the result. The rows written do not depend on the batch size, while here a smaller batch gives a noisier gradient and a different training path.',
    without: 'With one example per step the GPU sits idle, and the model jerks after every random text. With the whole dataset per step the direction is accurate, but in the same time you manage only a few steps.',
  },
  {
    id: 'learning-rate',
    what: {
      beginner: 'How strongly the model corrects itself after each mistake. With steps that are too large it overshoots the target, with steps that are too small it takes very long to learn.',
      engineer: 'The multiplier $\\eta$ applied to the optimizer step. It is usually the most important hyperparameter. It is changed during training according to a schedule: first **warmup**, then **cosine decay**.',
      deep: 'At the start the Adam moment estimates are still noisy and the curvature of the landscape is high, so the step is ramped up gradually. At the end a small step damps the mini-batch noise. The optimal value depends on the batch and the model width; the **µP** parameterization removes the dependence on width. The WSD (warmup–stable–decay) schedule does not require knowing the number of steps in advance.',
    },
    why: 'The gradient sets the direction but does not say how far to go. A tenfold error in the learning rate ruins training even with perfect data and architecture.',
    how: {
      beginner: 'At first the model moves carefully, because it does not understand anything yet. Then it speeds up and quickly picks up the basics. Towards the end the steps get smaller, to polish the details carefully.',
      engineer: 'The schedule of the mini-GPT in this app:\n- **Warmup**: the first 80 steps go linearly from almost zero to the maximum.\n- **Cosine**: a smooth decline from 0.003.\n- **Floor**: 5% of the maximum is left at the last step.\n\nThe value is computed at every step and passed to `optimizer.step`.',
      deep: 'Signs of an $\\eta$ that is too large: loss spikes, a gradient norm that constantly hits the clipping limit, NaN. Too small: a smooth but too shallow curve. The range is found with short runs that increase $\\eta$ by orders of magnitude (LR range test). For SFT the values are one or two orders of magnitude lower than in pre-training, so as not to destroy what has been learned. After resuming from a checkpoint, the position in the schedule has to be restored too: a repeated warmup or a jump to the maximum is clearly visible on the loss chart.',
    },
    io: { in: 'The step number and the schedule parameters', out: 'The number $\\eta$ for the current optimizer step' },
    related: [
      { id: 'gradient-descent', how: 'multiplies the gradient by this number' },
      { id: 'adamw', how: 'normalizes the step, so $\\eta$ is approximately the weight change' },
      { id: 'batch-size', how: 'a larger batch allows a larger step' },
      { id: 'underfitting', how: 'a typical consequence of a value that is too small' },
    ],
    example: 'The mini-GPT script, 1200 steps, maximum 0.003. Step 0: 0.0000375. Step 79, the end of warmup: 0.00297. Step 600, the middle: 0.001575. Step 1200: 0.00015.',
    formula: { tex: '\\eta(t) = \\eta_{max} \\cdot \\min\\!\\left(1, \\frac{t+1}{T_w}\\right) \\cdot \\left( f + (1 - f) \\cdot \\frac{1 + \\cos(\\pi t / T)}{2} \\right)', note: '$t$ is the step number, $T_w$ is the length of warmup, $T$ is the total number of steps, $f$ is the minimum share of the maximum. This is the exact schedule of mini-GPT: $T_w = 80$, $T = 1200$, $f = 0.05$.' },
    code: { lang: 'java', src: `/** Warmup + cosine decay, as in the mini-GPT training script */
record Schedule(double max, int warmup, int total, double floor) {
    double at(int step) {
        double warm = Math.min(1.0, (step + 1) / (double) warmup);
        double cos = 0.5 * (1 + Math.cos(Math.PI * step / total));
        return max * warm * (floor + (1 - floor) * cos);
    }
}

var schedule = new Schedule(3e-3, 80, 1200, 0.05);
for (int step = 0; step < 1200; step++) {
    float[] grads = backward(loader.next());
    clipByNorm(grads, 1.0);                   // guards against rare spikes
    optimizer.step(params, grads, schedule.at(step));
}` },
    analogy: 'Slow start in a load balancer (Envoy, AWS ALB): a new instance of a Java service receives traffic gradually, because the JIT is not warmed up yet and the caches are empty. Full load from the first second would cause timeouts. Warmup protects the model in the same way while the optimizer has not yet accumulated gradient statistics.',
    without: 'Without the multiplier, the step would equal the gradient itself or, in AdamW, one for every weight, and the model would fall apart within a few steps. With a constant value and no schedule, training works, but it starts riskily and ends up worse.',
  },
  {
    id: 'overfitting',
    what: {
      beginner: 'The model has memorized the answers instead of understanding the rule. It is brilliant on familiar questions and lost on new ones.',
      engineer: 'A gap between train loss and validation loss: the former keeps falling, the latter stops or rises. It arises when there is too little data for the capacity of the model or training goes on too long.',
      deep: 'In the classic picture, validation loss is U-shaped. Large networks also show double descent: after getting worse, quality improves again. In LLMs the problem more often takes the form of memorization: the model reproduces verbatim the texts that are repeated in the corpus. This is a risk of leaking personal data and copyrighted text.',
    },
    why: 'A model is needed for questions that were not in training. Overfitting shows that a low train loss no longer means usefulness, and tells you when to stop.',
    how: {
      beginner: 'A student has memorized the answers to last year’s exam questions. They will pass last year’s exam perfectly and fail the new one. To notice this, some of the tasks are not shown during training.',
      engineer: 'The sign: train loss falls, validation loss rises. Remedies:\n- more varied data, deduplication;\n- **early stopping**: keep the weights with the best validation loss;\n- weight decay and dropout;\n- fewer trainable parameters, for example LoRA instead of full fine-tuning.',
      deep: 'Cross-entropy on validation can rise while accuracy is still improving: the model becomes overconfident in its mistakes. So both metrics are watched. The validation set used to tune hyperparameters also gradually becomes “training” data, so a separate test set is kept for the final score. In pre-training on trillions of tokens there is almost no classic gap, because the model sees most texts once. In SFT on a few thousand examples it often appears as early as the second or third epoch.',
    },
    io: { in: 'The train loss and validation loss curves', out: 'A decision: stop, add data or strengthen regularization' },
    related: [
      { id: 'underfitting', how: 'the opposite problem: poor even on the training data' },
      { id: 'epoch', how: 'extra passes increase memorization' },
      { id: 'deduplication', how: 'removes repeats, which the model memorizes first' },
      { id: 'evaluation', how: 'exposes the gap on data the model has not seen' },
      { id: 'adamw', how: 'weight decay restrains the growth of weights' },
    ],
    example: 'The mini-GPT in this app has 443,232 parameters and only about 7000 answer tokens, that is about 63 parameters per token. The Chinchilla guideline is the reverse: 20 tokens per parameter. So it knows its topics almost by heart, and on an unrelated topic it produces memorized text about something else. Its validation loss is still low, because the validation set contains only new phrasings of the same topics: a poor sample hides the problem.',
    formula: { tex: '\\Delta = \\mathcal{L}_{val} - \\mathcal{L}_{train}, \\qquad t^* = \\arg\\min_t \\mathcal{L}_{val}(t)', note: '$\\Delta$ is the generalization gap, $t^*$ is the step at which training should have stopped (early stopping).' },
    code: { lang: 'java', src: `// Early stopping: keep the best weights, not the latest ones
final class EarlyStopping {
    private final int patience;
    private double best = Double.POSITIVE_INFINITY;
    private int badChecks;
    private float[] bestWeights;

    EarlyStopping(int patience) { this.patience = patience; }

    /** Returns true when it is time to stop. */
    boolean check(double valLoss, float[] weights) {
        if (valLoss < best - 1e-3) {
            best = valLoss;
            badChecks = 0;
            bestWeights = weights.clone();
            return false;
        }
        return ++badChecks >= patience;   // train still falls, validation does not
    }

    float[] bestWeights() { return bestWeights; }
}` },
    analogy: 'Speculative optimizations in HotSpot. During warm-up the JIT sees a single type at a call site, inlines its method and runs very fast. As soon as production brings a different type, deoptimization happens. The profile was accurate for the traffic it had seen and wrong for the new one. That is why warm-up should use varied data.',
    without: 'If you do not watch the gap, you will release a model with an excellent train loss that fails on the first real requests. Without held-out data this mistake is invisible until release.',
  },
  {
    id: 'underfitting',
    what: {
      beginner: 'The model has not learned even what it was shown. It makes mistakes on new questions and on familiar ones alike.',
      engineer: 'Both train loss and validation loss are high and close to each other. The causes: a model that is too small, too few steps, a poor learning rate, excessive regularization, or a bug in the code or data.',
      deep: 'In bias–variance terms this is high bias. For large LLMs it is the usual regime of pre-training: there is more data than the model can absorb, so train and validation loss almost coincide, and improvement comes from scale. Scaling laws describe exactly this region: the loss falls as a power function of parameters, data and compute.',
    },
    why: 'The cures for underfitting are the opposite of the cures for overfitting. If you get the diagnosis wrong and add regularization, the model becomes even weaker.',
    how: {
      beginner: 'A student leafed through the textbook once and went to the exam. They cannot answer even a question from the first chapter. They need more time, a better pace or more detailed explanations.',
      engineer: 'Diagnostics:\n- Compare the loss with $\\ln V$: if it is at that level, the model has learned nothing.\n- **Overfit one batch**: on a single batch the loss should fall almost to zero. If it does not, it is a bug in the code, not a model that is too small.\n- Then increase the steps, learning rate, width and depth; reduce dropout and weight decay.',
      deep: 'The level at which the loss is stuck hints at the cause. A plateau near $\\ln V$: gradients do not get through, the mask has zeroed out the loss or the targets are not shifted by one token. A plateau near the entropy of the token frequencies (unigram): the model has learned which tokens are frequent but does not use the context, so check the attention mask and positions. If there are no bugs, the power law gives a forecast: a few small runs of different sizes, a straight line in logarithmic coordinates, extrapolation. The exponent is small, so doubling the model gives a moderate but predictable gain.',
    },
    io: { in: 'The loss curves and baseline levels for comparison', out: 'A decision: train longer, change the learning rate, enlarge the model or look for a bug' },
    related: [
      { id: 'overfitting', how: 'the opposite problem: good on training data, poor on new data' },
      { id: 'learning-rate', how: 'a value that is too small or too large is the most common cause' },
      { id: 'parameters', how: 'their number limits how much the model can learn' },
      { id: 'epoch', how: 'more passes help if what the model lacks is steps' },
      { id: 'loss', how: 'its level relative to $\\ln V$ shows whether there is progress' },
    ],
    example: 'At the start of training, the mini-GPT in this app is underfitting: loss 6.65 with $\\ln 768 \\approx 6.64$, and instead of an answer it repeats a single token. Within the first few dozen steps it learns that “a” and “the” are frequent, but it cannot yet put together a coherent sentence.',
    formula: { tex: '\\mathcal{L}(N) \\approx \\mathcal{L}_{\\infty} + a \\cdot N^{-\\alpha}', note: '$N$ is the number of parameters (similarly for tokens), $\\mathcal{L}_{\\infty}$ is the irreducible entropy of the text, $a$ and $\\alpha$ are constants determined experimentally.' },
    code: { lang: 'python', src: `import math

# A check before a long run: can the model memorize a single batch?
def overfit_one_batch(model, x, y, steps=300, lr=1e-3):
    opt = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=0.0)
    for step in range(steps):
        logits = model(x)                                   # [B, T, V]
        loss = F.cross_entropy(logits.flatten(0, 1), y.flatten())
        if step == 0:
            print('start', loss.item(), 'expected', math.log(logits.size(-1)))
        opt.zero_grad()
        loss.backward()
        opt.step()
    return loss.item()

final = overfit_one_batch(model, x, y)
# Could not memorize 1 batch: look for a bug, not for a bigger GPU
assert final < 0.1, f'loss stuck at {final:.2f}'` },
    analogy: 'PostgreSQL statistics with `default_statistics_target = 1`. The planner gets it wrong even on data that `ANALYZE` has just read, because a single-bucket histogram cannot describe the distribution. Running `ANALYZE` again does not help; more buckets are needed. But if the structure is sufficient and few rows were read, then what is lacking is data.',
    without: 'If you do not recognize underfitting, you can spend weeks cleaning data for a model that only lacks steps or parameters, or spend the budget on a bigger model instead of fixing one mask.',
  },
];
