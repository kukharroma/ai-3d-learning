import type { Article } from '../../types';

export const ARTICLES: Article[] = [
  {
    id: 'prompt',
    what: {
      beginner: 'The text a person writes to the model: questions, tasks, examples. All the model knows about the specific situation is what this text contains.',
      engineer: 'The input sequence where inference starts. The application wraps the user’s text in a **chat template**: it adds role markers such as `<user>` and `<assistant>`, the system instruction and the conversation history. The model sees one continuous run of tokens.',
      deep: 'The condition $c$ in the distribution $P(x \\mid c)$. The weights do not change during a request, so all adaptation to the task (in-context learning) happens through the activations that the prompt produces. There is no hard boundary between instruction and data: tokens mark the roles, and the model was taught from examples to respect them. This is where prompt injection comes from.',
    },
    why: 'The model has no session and does not remember earlier calls. The prompt is the only channel through which the application passes it the task, the data and the desired answer format.',
    how: {
      beginner: 'The model reads the whole text and tries to continue it in the most natural way. If the text looks like a question to an assistant, the natural continuation is an answer. The more precisely the task is described, the less the model has to guess.',
      engineer: '- The application assembles the messages: system, history, the new request.\n- The chat template serializes them into one sequence with role markers.\n- The tokenizer turns it into numbers.\n- The assistant marker comes last: after it the model starts writing the answer.\n\nThis application’s mini-GPT uses the template `<bos><user>text<assistant>`.',
      deep: 'The order of the parts affects cost. Servers reuse the KV cache of a shared prefix (prefix caching), so stable parts go at the start and variable ones at the end: one change at the start makes the cache of all later text unusable. A wrong template or an extra `<bos>` noticeably hurts quality, because the model was fine-tuned on an exact format. In long prompts, facts from the middle are used less well than facts from the start or the end (the lost in the middle effect).',
    },
    io: { in: 'The user’s text, plus a system instruction and conversation history if needed', out: 'One sequence with role markers: `<bos><user>Why is the sky blue?<assistant>`' },
    related: [
      { id: 'tokenization', how: 'the next step: turns the prompt text into tokens' },
      { id: 'system-prompt', how: 'sits at the start of the same sequence and sets the rules' },
      { id: 'context-window', how: 'limits the combined length of the prompt and the answer' },
      { id: 'guardrails', how: 'protect against foreign instructions hidden in the prompt data' },
    ],
    example: 'The request “Fix the code” without the code itself forces the model to guess. The request “Here is a Java method that throws a NullPointerException on line 12. Explain the cause and suggest a fix” contains the data, the symptom and the expected result.',
    code: { lang: 'java', src: `// Chat template: a role marker is a separate token, not text
int[] encodeChat(Tokenizer tok, List<Message> history) {
    IntStream.Builder ids = IntStream.builder();
    ids.add(tok.specialId("<bos>"));
    for (Message m : history) {
        ids.add(tok.specialId("<" + m.role() + ">"));   // <user> or <assistant>
        // text is encoded as ordinary characters: it cannot fake a role
        for (int id : tok.encode(m.text().strip())) ids.add(id);
    }
    ids.add(tok.specialId("<assistant>"));              // the model writes next
    return ids.build().toArray();
}` },
    analogy: 'A request to a stateless REST service. The server has no `HttpSession`, so the client sends all the required state every time. The chat template plays the role of the wire format: role markers separate the parts of a message the way an empty line in HTTP separates the headers from the body. The difference is that an HTTP parser enforces boundaries strictly, while the model respects them only because it was trained to.',
    without: 'With nothing but `<bos>`, the model would generate random plausible text that resembles its training data. It would have no task, no data and no addressee.',
  },
  {
    id: 'tokenization',
    what: {
      beginner: 'Splitting text into small pieces: words, parts of words, punctuation marks. The model does not see individual letters; it works with these pieces.',
      engineer: 'Converting a string into a sequence of tokens from a fixed vocabulary. The most common algorithm is **BPE** (Byte Pair Encoding): it starts from the smallest units and merges adjacent pairs according to a table of rules built before the model is trained.',
      deep: 'Usually a reversible encoding with a fixed vocabulary. Many production tokenizers work on UTF-8 bytes: 256 base symbols cover any input, so `<unk>` is not needed. Alternatives are Unigram LM (available in SentencePiece) and WordPiece, which BERT used. Vocabulary size is a trade-off between sequence length and the size of the embedding and logit matrices.',
    },
    why: 'A vocabulary of whole words would be endless, and splitting into letters would give sequences that are far too long. Subwords strike a balance: a frequent word takes one token, a rare one is made of several.',
    how: {
      beginner: 'There is a ready-made list of pieces that occur often in texts. If the word “sky” is in the list as a whole, it becomes one piece. A rare word is assembled from several known parts, like a figure built from blocks.',
      engineer: '- **Pre-tokenization**: a regular expression splits the text into words, usually together with the space before each word.\n- **Merge**: in each word, we find the adjacent pair with the lowest rank in the merge table and merge it.\n- We repeat until no pair has a rule.\n\nThe vocabulary of this application’s mini-GPT has 768 tokens, and its base units are characters, not bytes.',
      deep: 'The rank is the order in which the rule appeared during tokenizer training, so encoding is deterministic. A Cyrillic letter takes two bytes in UTF-8, and English dominates the corpora, so the same content in Ukrainian usually costs more tokens. The same design causes well-known weaknesses: models struggle to count the letters in a word, and long numbers are split into groups of digits (up to three in Llama 3). Special tokens must not be recognized in user text, otherwise the user can fake a role.',
    },
    io: { in: 'A text string: `Why is the sky blue?`', out: 'A list of tokens: `["Why", " is", " the", " sky", " blue", "?"]`' },
    related: [
      { id: 'tokenizer-training', how: 'creates the vocabulary and the merge table that encoding uses' },
      { id: 'token-ids', how: 'each token that is found gets replaced by its number' },
      { id: 'context-window', how: 'window length is counted in tokens' },
      { id: 'input-tokens', how: 'the split determines how much a request costs' },
    ],
    example: 'An illustrative split: “unhappiness” → `un` + `happi` + `ness`. Three tokens instead of eleven letters. The frequent word “ sky”, space included, takes one token.',
    formula: { tex: '(a, b)^{*} = \\arg\\min_{(a,b)\\, \\in\\, \\mathrm{pairs}(w)} \\mathrm{rank}(a, b)', note: '$w$ is the current split of the word, $\\mathrm{pairs}(w)$ are its adjacent pairs, $\\mathrm{rank}$ is the number of the rule in the merge table. A pair without a rule has rank $\\infty$.' },
    code: { lang: 'java', src: `// BPE: merge the lowest-ranked pair while there is something to merge
List<String> bpe(String word, Map<Pair, Integer> ranks) {
    List<String> parts = new ArrayList<>(
        word.codePoints().mapToObj(Character::toString).toList());
    while (true) {
        int best = -1, bestRank = Integer.MAX_VALUE;
        for (int i = 0; i + 1 < parts.size(); i++) {
            Pair pair = new Pair(parts.get(i), parts.get(i + 1));
            int rank = ranks.getOrDefault(pair, Integer.MAX_VALUE);
            if (rank < bestRank) { bestRank = rank; best = i; }
        }
        if (best < 0) return parts;              // no more rules
        String merged = parts.get(best) + parts.remove(best + 1);
        parts.set(best, merged);
    }
}` },
    analogy: 'Zstandard compression with a trained dictionary. The dictionary is built in advance from data samples and shipped separately from the messages, and the encoder and decoder must have the same version of it. BPE itself started out as a compression algorithm (Philip Gage, 1994).',
    without: 'Text would have to be fed in as bytes. The vocabulary would shrink to 256 entries, but sequences would become several times longer, and the cost of attention grows quadratically. Such models exist in research (ByT5, for example), but they have not become mainstream.',
  },
  {
    id: 'token-ids',
    what: {
      beginner: 'Every piece of text has its own number in the model’s vocabulary. From here on the computer works only with these numbers, not with the text.',
      engineer: 'An array of integers `int[T]`, where each value is the index of a token in a vocabulary of size $V$. Numbers are what the model takes as input and returns as output. In mini-GPT $V = 768$, and numbers 0–5 are reserved for special tokens.',
      deep: 'The numbers are categories: the closeness of 41 and 42 means nothing, and arithmetic on them makes no sense. The only link between a number and the model is a row of the embedding matrix, so the tokenizer and the weights are versioned together. Tokens that are in the vocabulary but hardly ever appeared during training keep nearly random vectors and cause strange behavior (glitch tokens).',
    },
    why: 'A neural network computes with numbers, not strings. A number is the most compact reference to a token’s vector in the embedding matrix and, after generation, to the text that has to be shown.',
    how: {
      beginner: 'It works like a cloakroom: you hand in an item and get a numbered ticket. The number says nothing about the item, but the item can always be found by it.',
      engineer: '- `encode`: token → lookup in a `HashMap<String, Integer>` → number.\n- `decode`: for each number we take `vocab[id]` and concatenate the strings.\n- Special tokens (`<bos>`, `<eos>`, role markers) have their own numbers, and the user does not see them.',
      deep: 'A vocabulary of up to 65,536 tokens fits in `uint16`, so it is convenient to store a training corpus as one contiguous binary file of numbers and read it through mmap; larger vocabularies need `uint32`. The matrix size is often padded to a multiple of 64 or 128, because the GPU works more efficiently that way. A token of a byte-level vocabulary may contain only part of a UTF-8 character, so during streaming the decoder buffers bytes until the character is complete. A new special token means a new row in the embedding matrix, which still has to be trained.',
    },
    io: { in: 'A list of tokens: `["Why", " is", " the", " sky", " blue", "?"]`', out: 'An array `int[T]`, each value from 0 to $V - 1$' },
    related: [
      { id: 'tokenization', how: 'decides which tokens the text is split into' },
      { id: 'embeddings', how: 'the token number selects a row of the vector matrix' },
      { id: 'sampling', how: 'returns the number of the next token' },
      { id: 'response', how: 'the numbers are turned back into text for the user' },
    ],
    example: 'In mini-GPT: “Why is the sky blue?” → `[208, 167, 168, 458, 342, 138]`. With a different tokenizer the same numbers would decode into completely different text.',
    code: { lang: 'java', src: `// A two-way vocabulary: token → number and number → token
final class Vocab {
    private final String[] tokens;                     // number → text
    private final Map<String, Integer> ids = new HashMap<>();

    Vocab(String[] tokens) {
        this.tokens = tokens;
        for (int id = 0; id < tokens.length; id++) ids.put(tokens[id], id);
    }

    int[] encode(List<String> parts) {
        int unk = ids.get("<unk>");
        return parts.stream().mapToInt(p -> ids.getOrDefault(p, unk)).toArray();
    }

    String decode(int[] seq) {
        return Arrays.stream(seq).mapToObj(id -> tokens[id])
            .collect(Collectors.joining());
    }
}` },
    analogy: 'A JPA field with `@Enumerated(EnumType.ORDINAL)`. The database holds a number, and the order of the constants in the enum gives it meaning. Reorder the constants and old records point to the wrong values, with no exception at all. A wrong vocabulary breaks a model just as quietly.',
    without: 'The model could not find a token’s vector: the embedding matrix is addressed only by an integer index. Turning the generation result back into text would be impossible too.',
  },
  {
    id: 'embeddings',
    what: {
      beginner: 'Turning a word’s number into a set of numbers that describes its meaning. Words with similar meanings get similar sets.',
      engineer: 'A table $E$ of shape `[V, d]`, in which row $i$ is the learned vector of token $i$. The operation is a plain row selection by index. In mini-GPT this is `[768, 96]`, that is, 73,728 numbers.',
      deep: 'A linear projection of a one-hot vector, implemented as a lookup. The vector is static: the word “bank” has the same embedding for a financial institution and for the side of a river, and the attention layers are what tell them apart. Some models use the same matrix for the logits too (weight tying), which saves $V \\cdot d$ parameters. In Llama 3 8B the matrices are separate: two of 128,256 × 4096, about 1.05 billion parameters in total out of 8 billion.',
    },
    why: 'Token numbers by themselves have no meaning. For the network to compare, add and mix tokens, each of them has to become a point in a space where closeness means something.',
    how: {
      beginner: 'Every word has a card with a set of numbers. At first the numbers are random. During training the model changes them little by little, and words that are used in similar ways end up with similar cards.',
      engineer: '- The input is `int[T]`.\n- For each number we copy the matching row of matrix $E$.\n- The output is a `[T, d]` tensor, which then passes through all the layers.\n\nThese are the model’s first hidden states.',
      deep: 'A lookup gives the same result as multiplying a one-hot vector by the matrix, but in $O(d)$ instead of $O(V \\cdot d)$. The gradient from the input side is sparse: it touches only the tokens in the current batch. With weight tying, the same rows also receive a dense gradient from the softmax at the output. Some models multiply the embedding by $\\sqrt{d}$ (the original transformer, Gemma) to even out the scale. Token vectors should not be confused with the output of an embedding model: that one describes a whole text and is the output of a network.',
    },
    io: { in: 'Token numbers `int[T]`', out: 'A matrix `float[T][d]`; in mini-GPT `[T, 96]`' },
    related: [
      { id: 'token-ids', how: 'serve as row indices into the embedding table' },
      { id: 'hidden-states', how: 'embeddings are their initial value' },
      { id: 'positional', how: 'supplies the order information that a token vector lacks' },
      { id: 'logits', how: 'with weight tying, computed through the same matrix' },
      { id: 'vector-space', how: 'explains what closeness of two vectors means' },
    ],
    example: 'The classic word2vec example: the vector “king” − “man” + “woman” lies close to the vector for “queen”. In an LLM the embedding is only the start; the full meaning of a word is assembled in the later layers.',
    formula: { tex: 'x_t = E[\\,id_t\\,] = \\mathrm{onehot}(id_t)\\, E', note: '$E$ is the embedding matrix `[V, d]`, $id_t$ is the token number at position $t$, $\\mathrm{onehot}$ is a vector of length $V$ with a one at position $id_t$.' },
    code: { lang: 'python', src: `import numpy as np

V, D = 768, 96                              # mini-GPT vocabulary and width
rng = np.random.default_rng(0)
E = rng.normal(0, 0.02, (V, D))             # random start, then training

def embed(ids):
    """[T] numbers -> [T, D]: row selection with no multiplication."""
    return E[np.asarray(ids)]

def embed_as_matmul(ids):
    """The same in linear algebra terms, but V times more expensive."""
    onehot = np.eye(V)[ids]                 # [T, V]
    return onehot @ E                       # [T, D]

ids = [1, 3, 208, 167, 168, 458, 342, 138, 4]   # <bos> <user> ... <assistant>
assert np.allclose(embed(ids), embed_as_matmul(ids))` },
    analogy: 'Replacing a full table scan with a primary key lookup. The formula says: multiply the one-hot vector by the whole matrix, that is, scan the table with a condition that is true for one row. The implementation reads that row directly by index. A query planner makes the same kind of equivalent substitution: the result is the same, the cost is not.',
    without: 'Only bare numbers would remain. To the network, token 500 would look ten times “bigger” than token 50, although there is no order between them. Transferring knowledge from one word to a similar one would be impossible.',
  },
  {
    id: 'positional',
    what: {
      beginner: 'A way to tell the model the order of the words. “Only Ivan saw Maria” and “Ivan saw only Maria” consist of the same words but mean different things.',
      engineer: 'Attention without a mask does not depend on token order, so position is added separately. The modern standard is **RoPE** (Rotary Position Embedding): the Q and K vectors are rotated by an angle proportional to the position number. V and the embeddings themselves do not change.',
      deep: 'Without positions, attention is permutation equivariant: permute the tokens and the output is permuted the same way. The causal mask breaks this symmetry, so a decoder can partly recover order from the mask alone, but not precisely. Explicit encoding options are sinusoids (the original transformer), learned vectors (GPT-2, up to 1024 positions), ALiBi (a linear penalty for distance) and RoPE (Llama, Qwen, Mistral).',
    },
    why: 'The meaning of a sentence depends on word order. The model has to tell the previous word apart from a word a hundred tokens away.',
    how: {
      beginner: 'Each word gets something like a clock hand. The first word’s hand points at one mark, the second word’s at the next, and so on. The angle between two hands shows how far apart the words are.',
      engineer: 'A head’s vector is split into pairs of coordinates. Pair $p$ at position $t$ is rotated by the angle $t \\cdot \\theta_p$. After that, the dot product of Q and K depends on the positions only through their difference.\n\nIn mini-GPT a head has 24 dimensions, that is, 12 pairs. The first pair turns by 1 radian per token, the last by about 0.0002 radians.',
      deep: 'Fast pairs distinguish nearby positions precisely, slow ones distant positions. For a longer context the frequencies are scaled: linear interpolation, NTK-aware scaling, YaRN. A larger base also slows the rotation: 10,000 in Llama 2, 500,000 in Llama 3. Beyond the training length, without scaling, quality drops sharply. There are two pairing schemes: adjacent coordinates, or the first half of the vector with the second; mix them up when converting weights and the model produces nonsense. The angles are computed in FP32, because FP16 lacks the precision for large positions.',
    },
    io: { in: 'Q and K of shape `[T, heads, head_dim]` and the position of the first token', out: 'Q and K of the same shape and length, but rotated' },
    related: [
      { id: 'qkv', how: 'only Q and K are rotated' },
      { id: 'self-attention', how: 'thanks to RoPE the score accounts for the distance between tokens' },
      { id: 'kv-cache', how: 'stores keys already rotated, so positions continue from the cache length' },
      { id: 'context-window', how: 'a longer window requires frequency scaling' },
    ],
    example: 'The tokens at positions 3 and 5 have the same relative angle as the tokens at positions 103 and 105. So a learned rule like “look two tokens back” works anywhere in the text.',
    formula: { tex: '\\begin{pmatrix} \\tilde u \\\\ \\tilde v \\end{pmatrix} = \\begin{pmatrix} \\cos t\\theta_p & -\\sin t\\theta_p \\\\ \\sin t\\theta_p & \\cos t\\theta_p \\end{pmatrix} \\begin{pmatrix} u \\\\ v \\end{pmatrix}, \\qquad \\theta_p = b^{-2p/d_{head}}', note: '$(u, v)$ is a pair of Q or K coordinates, $t$ is the token position, $p$ is the pair number counted from 0, $b$ is the base (10,000 in mini-GPT), $d_{head}$ is the head size.' },
    code: { lang: 'java', src: `// RoPE: rotate each pair of coordinates of one head
static void applyRope(float[] x, int pos, double base) {
    int headDim = x.length;                          // 24 in mini-GPT
    for (int p = 0; p < headDim / 2; p++) {
        double angle = pos / Math.pow(base, 2.0 * p / headDim);
        float cos = (float) Math.cos(angle);
        float sin = (float) Math.sin(angle);
        float u = x[2 * p], v = x[2 * p + 1];
        x[2 * p]     = u * cos - v * sin;
        x[2 * p + 1] = u * sin + v * cos;
    }
}

// Called for every token and every head; V is left alone
static void rotate(float[] q, float[] k, int pos) {
    applyRope(q, pos, 10_000);
    applyRope(k, pos, 10_000);
}` },
    analogy: 'A relational table is a set of rows with no order. For order to matter, it is stored in a separate column. The window function `LAG(value, 2) OVER (ORDER BY pos)` relies on a relative offset and does not care about the absolute row number. RoPE gives attention exactly this kind of relative distance.',
    without: 'The model would see almost a “bag of words”: the sentences “Only Ivan saw Maria” and “Ivan saw only Maria” would look very similar to it. The causal mask gives a weak hint about order, but exact distances cannot be read from it.',
  },
  {
    id: 'transformer-layer',
    what: {
      beginner: 'One step of text processing. In it, each word first learns something from the other words and then works through what it heard. Large models have dozens of such steps.',
      engineer: 'A block of two parts: **self-attention** mixes information between tokens, and the **FFN** processes each token separately. There is normalization before each part and a residual connection around it. Input and output have the same shape `[T, d]`, so blocks are stacked one after another.',
      deep: 'The typical modern set: pre-norm with RMSNorm, RoPE, GQA, SwiGLU. All layers have the same structure but different weights. Mini-GPT has 4 layers of 92,352 parameters each; Llama 3 8B has 32 layers of 218 million each. Computation per layer is $O(T \\cdot d^2)$ for the projections and FFN and $O(T^2 \\cdot d)$ for attention.',
    },
    why: 'One exchange of information is not enough. To understand “he opened it with a key”, you first have to work out who “he” is, and only then what was opened. Each layer builds on the conclusions of the previous one.',
    how: {
      beginner: 'Like several rounds of a meeting: in each round the participants listen to their colleagues and then draw their own conclusions. After a few rounds everyone has a much fuller picture than at the start.',
      engineer: '- RMSNorm → self-attention → add the result to the input.\n- RMSNorm → FFN → add the result again.\n- Pass `[T, d]` to the next layer.\n\nThe block itself keeps no request state: the changing data lives in the hidden states and the KV cache.',
      deep: 'Interpretability research shows a rough division of labor: early layers extract local and syntactic features, middle ones facts and relations, late ones prepare the choice of the next token. The boundaries are blurry. Removing one middle layer often does little harm to quality, and layer pruning and early exit build on this. In MoE models the FFN is replaced by a set of experts, and in hybrid architectures some attention layers are replaced by Mamba or another scheme with cost linear in length.',
    },
    io: { in: 'Hidden states of the previous layer `[T, d]`', out: 'Refined hidden states of the same shape `[T, d]`' },
    related: [
      { id: 'self-attention', how: 'the first half of the layer: data exchange between tokens' },
      { id: 'ffn', how: 'the second half of the layer: processes each token separately' },
      { id: 'residual', how: 'connects the input of each half to its output' },
      { id: 'norm', how: 'evens out the scale before each half' },
      { id: 'hidden-states', how: 'the data the layer receives and adds to' },
    ],
    example: 'In the sentence “The lock had rusted, and the key would not turn”, the word “key” on its own could be a tool, a button on a keyboard or a musical key. After the first layers its vector already contains a contribution from the words “lock” and “rusted”, so only one meaning remains.',
    formula: { tex: 'h = x + \\mathrm{Attn}(\\mathrm{Norm}(x)), \\qquad y = h + \\mathrm{FFN}(\\mathrm{Norm}(h))', note: '$x$ is the layer input, $h$ is the state after attention, $y$ is the layer output. All three have shape `[T, d]`.' },
    code: { lang: 'python', src: `class Block:
    """One transformer layer: [T, d] -> [T, d]."""

    def __init__(self, norm1, attn, norm2, ffn):
        self.norm1, self.attn = norm1, attn
        self.norm2, self.ffn = norm2, ffn

    def forward(self, x, cache):
        # 1. Tokens exchange information
        h = x + self.attn(self.norm1(x), cache)
        # 2. Each token is processed separately
        return h + self.ffn(self.norm2(h))


def run_layers(blocks, x, caches):
    for block, cache in zip(blocks, caches):    # mini-GPT has 4 layers
        x = block.forward(x, cache)
    return x` },
    analogy: 'Stages of a Spark job. Attention is a wide transformation: every row needs data from other rows, so a shuffle is unavoidable. The FFN is a narrow transformation, an ordinary `map` that is easy to parallelize by rows. A layer alternates shuffle and map, and the dataset schema does not change between stages.',
    without: 'Remove all the layers and only the embeddings and the logit computation remain. Such a model predicts the next token from the current one alone, so it becomes a bigram table. Losing one layer out of many usually lowers quality but does not destroy the model.',
  },
  {
    id: 'self-attention',
    what: {
      beginner: 'The way each word looks at the earlier words and decides which of them matter to it. It takes more information from the important ones and almost none from the rest.',
      engineer: 'Each token compares its Query with the Key of every visible token, turns the scores into weights with softmax and collects the weighted sum of their Values. Input and output have shape `[T, d]`. This is the only place in a transformer where tokens exchange data.',
      deep: 'A mixing operator whose coefficients are computed from the data at request time. Time is $O(T^2 d)$, and memory in a naive implementation is $O(T^2)$ per head. Generative models apply a causal mask: a token sees only itself and earlier tokens. The prefix **self** means that Q, K and V come from the same sequence; in cross-attention K and V are taken from another one.',
    },
    why: 'The meaning of a word depends on context, and the relevant spot may be a thousand tokens away. Attention connects any two tokens in one step. A recurrent network would pass this information through all the intermediate steps and gradually lose it.',
    how: {
      beginner: 'In the sentence “Maria put the phone in her bag because it needed charging”, the word “it” looks for what it stands for. It scores all the earlier words, “phone” gets the most attention, and part of its meaning flows into the word “it”.',
      engineer: '- Projections: $Q = XW_Q$, $K = XW_K$, $V = XW_V$.\n- Scores: $QK^\\top / \\sqrt{d_{head}}$, shape `[T, T]`.\n- Mask: future positions are set to $-\\infty$.\n- Softmax over a row gives weights that sum to 1.\n- We multiply the weights by V and apply the projection $W_O$.',
      deep: 'Dividing by $\\sqrt{d_{head}}$ keeps the variance of the dot product close to 1; otherwise softmax saturates and the gradient vanishes. **FlashAttention** computes the exact result in blocks in fast GPU memory and never stores the `[T, T]` matrix: memory grows linearly, although time stays quadratic. Sliding window, sparse and linear attention get around the square, but at the price of losing some connections. With a KV cache, one decode step costs $O(T \\cdot d)$.',
    },
    io: { in: 'Normalized hidden states `[T, d]` plus K and V of earlier tokens from the cache', out: 'A `[T, d]` tensor that is added to the residual stream' },
    related: [
      { id: 'qkv', how: 'the three projections the computation is made of' },
      { id: 'attention-matrix', how: 'the intermediate result: attention weights after softmax' },
      { id: 'multi-head', how: 'the same mechanism run several times in parallel' },
      { id: 'kv-cache', how: 'removes the need to compute K and V again' },
      { id: 'positional', how: 'adds distance information to the scores' },
    ],
    example: 'Q = [1; 0], keys [1; 0], [0; 1], [1; 1], values 10, 0, 20. Scores after dividing by √2: 0.71; 0; 0.71. Weights: 0.40; 0.20; 0.40. Result: 0.40 · 10 + 0.20 · 0 + 0.40 · 20 = 12.',
    formula: { tex: '\\mathrm{Attention}(Q, K, V) = \\mathrm{softmax}\\!\\left( \\frac{QK^\\top}{\\sqrt{d_{head}}} + M \\right) V', note: '$d_{head}$ is the head size (24 in mini-GPT), $M$ is the causal mask: 0 for visible positions and $-\\infty$ for future ones.' },
    code: { lang: 'java', src: `// One head with a causal mask: [T][headDim] → [T][headDim]
static float[][] attention(float[][] q, float[][] k, float[][] v) {
    int T = q.length, headDim = q[0].length;
    float scale = (float) (1 / Math.sqrt(headDim));
    float[][] out = new float[T][headDim];

    for (int t = 0; t < T; t++) {
        float[] w = new float[t + 1];          // no future tokens here
        for (int s = 0; s <= t; s++) w[s] = dot(q[t], k[s]) * scale;
        softmax(w);                            // now w sums to 1

        for (int s = 0; s <= t; s++)
            for (int i = 0; i < headDim; i++)
                out[t][i] += w[s] * v[s][i];
    }
    return out;
}` },
    analogy: 'A self-join with aggregation: `SELECT a.pos, SUM(w * b.v) FROM tokens a JOIN tokens b ON b.pos <= a.pos GROUP BY a.pos`, where `w` is the softmax weight of the pair within its group. The condition `b.pos <= a.pos` is the causal mask. There is no equality key, so the plan is a nested loop and the cost is quadratic.',
    without: 'Tokens stop exchanging data. The FFN processes each position separately, so the model would predict the next word from the current one alone.',
  },
  {
    id: 'qkv',
    what: {
      beginner: 'Each word prepares three things: a question “what am I looking for?”, a label “what I have”, and the content it hands over if the question and the label match.',
      engineer: 'Three linear projections of the same vector: $Q = XW_Q$, $K = XW_K$, $V = XW_V$. The dot product of one token’s Q and another’s K gives a match score, and V is the data that gets passed on. In mini-GPT each matrix has shape `[96, 96]` and serves 4 heads of 24 dimensions.',
      deep: 'Separate $W_Q$ and $W_K$ make the relation asymmetric: “it” can look for “phone” even if “phone” is not looking for “it”. A separate $W_V$ splits the feature used for the search from what is passed on. The product $W_Q W_K^\\top$ decides whom to listen to (the QK circuit), and $W_V W_O$ decides what exactly to pass (the OV circuit).',
    },
    why: 'What a token looks for, how it is found and what it hands over are three different roles. Separate matrices let the model learn each one independently.',
    how: {
      beginner: 'Like a library: a reader’s request is compared with the lettering on the spines, and what goes home is the content of the book, not the spine. If several books fit, the model takes a little from each.',
      engineer: '- We multiply the normalized token vector by $W_Q$, $W_K$ and $W_V$.\n- We cut the result into heads: `[T, 96]` → `[T, 4, 24]`.\n- We apply RoPE to Q and K and leave V unchanged.\n- We write K and V to the KV cache; Q is needed only for this step.',
      deep: 'During inference Q lives for one step, while K and V have to be kept for the whole generation, so they are where the savings are made. In **GQA** several Q heads share one KV pair (Llama 3 8B: 32 Q heads and 8 KV), in MQA there is one pair for all of them, and MLA in DeepSeek-V2 stores a compressed latent vector. Some models normalize Q and K before the product (QK-Norm) so that the scores do not blow up during training. In code the three projections are often combined into one matrix to get a single matmul call.',
    },
    io: { in: 'Hidden states after RMSNorm, `[T, d]`', out: 'Three tensors Q, K, V of shape `[T, heads, head_dim]`' },
    related: [
      { id: 'self-attention', how: 'compares Q with K and weights V' },
      { id: 'multi-head', how: 'splits each projection between the heads' },
      { id: 'kv-cache', how: 'stores K and V of tokens already processed' },
      { id: 'positional', how: 'rotates Q and K according to position' },
      { id: 'weights-biases', how: 'the projections are ordinary learned weight matrices' },
    ],
    example: 'In the phrase “Maria put the phone in her bag because it”, the Q of the token “it” might mean “looking for a singular noun for a thing”. The K of the token “phone” matches this, and the K of the token “Maria” does not. V carries the meaning: a device that can run out of power. This is a simplification: real features have no human names.',
    formula: { tex: 'Q = XW_Q, \\quad K = XW_K, \\quad V = XW_V, \\qquad s_{tj} = \\frac{q_t \\cdot k_j}{\\sqrt{d_{head}}}', note: '$X$ are the hidden states `[T, d]`, $W_Q, W_K, W_V$ are learned matrices, $s_{tj}$ is how well token $j$ fits token $t$.' },
    code: { lang: 'java', src: `// Three projections of one vector, then a split into heads
Qkv project(float[] x, int pos) {                  // x is already after RMSNorm
    float[][] q = split(matmul(x, wq));            // [96] → [4][24]
    float[][] k = split(matmul(x, wk));
    float[][] v = split(matmul(x, wv));
    for (int h = 0; h < heads; h++) {
        applyRope(q[h], pos, 10_000);              // only Q and K get the position
        applyRope(k[h], pos, 10_000);
    }
    cache.append(k, v);                            // no need to store Q
    return new Qkv(q, k, v);
}

float[][] split(float[] x) {
    float[][] parts = new float[heads][];
    for (int h = 0; h < heads; h++)
        parts[h] = Arrays.copyOfRange(x, h * headDim, (h + 1) * headDim);
    return parts;
}` },
    analogy: 'A search in Elasticsearch. Q is the search query, K is the indexed field that `_score` is computed on, V is the `_source` the client receives. One thing is indexed and another is returned. The difference: attention returns not the top documents but a blend of all the `_source` values, weighted by the normalized `_score`.',
    without: 'With $Q = K = V = X$ the relation becomes symmetric, and a token reacts mostly to tokens similar to itself. A pronoun cannot find its noun, because their vectors are different.',
  },
  {
    id: 'attention-matrix',
    what: {
      beginner: 'A table of “who looks at whom”. A row is the word that is reading, a column is the word it looks at. The bigger the number, the more attention.',
      engineer: 'A matrix $A$ of shape `[T, T]`, separate for each head of each layer. Row $t$ is the attention distribution of token $t$, and its elements sum to 1. Because of the causal mask, everything above the diagonal is zero. In one pass mini-GPT computes 16 such matrices: 4 layers with 4 heads each.',
      deep: 'The result of softmax over $QK^\\top / \\sqrt{d_{head}}$ with a $-\\infty$ mask. A large weight does not yet prove an effect on the answer: the contribution also depends on the norm of V and on what later layers do with it. So the matrix is a handy instrument for observation but a weak explanation of the model’s decisions.',
    },
    why: 'These weights decide how much information passes from one token to another. For a person, the matrix is also a chance to see an intermediate result inside the model.',
    how: {
      beginner: 'Each word has 100% of attention and divides it between itself and the earlier words. For example, “it” gives 70% to the word “phone” and spreads the rest over the others. Looking ahead is not allowed: the next words do not exist yet.',
      engineer: '- We compute the scores $s_{tj} = q_t \\cdot k_j / \\sqrt{d_{head}}$.\n- For $j > t$ we set $-\\infty$: after softmax there will be an exact zero.\n- We apply softmax to each row.\n- We multiply the row by V.\n\nWith a KV cache, each decode step produces just one new row of length $T$.',
      deep: 'Trained models show recognizable patterns. An **induction head** looks for an earlier occurrence of the current token and looks at what followed it. An **attention sink** is a large weight on the first token when a head has nothing to add; because of it you cannot simply throw away the start of the context, so StreamingLLM deliberately keeps the first tokens. The full matrix is expensive: 32 heads and 8192 tokens in FP16 take 4 GiB for a single layer, so FlashAttention never holds all of it in memory.',
    },
    io: { in: 'Q and K of one head, `[T, head_dim]`', out: 'A lower triangular weight matrix `[T, T]` whose rows each sum to 1' },
    related: [
      { id: 'self-attention', how: 'multiplies this matrix by V' },
      { id: 'qkv', how: 'provides the Q and K the scores are computed from' },
      { id: 'softmax', how: 'turns a row of scores into a distribution' },
      { id: 'multi-head', how: 'each head has its own matrix' },
    ],
    example: 'Three tokens. Row of the first: [1; 0; 0]. Of the second: [0.3; 0.7; 0]. Of the third: [0.1; 0.6; 0.3]. The third token takes 60% of its information from the second, and each row sums to 1.',
    formula: { tex: 'A_{tj} = \\begin{cases} \\dfrac{\\exp(s_{tj})}{\\sum_{i \\le t} \\exp(s_{ti})}, & j \\le t \\\\[1em] 0, & j > t \\end{cases}', note: '$s_{tj}$ is the match score between the Q of token $t$ and the K of token $j$. The condition $j \\le t$ is the causal mask.' },
    code: { lang: 'java', src: `// Attention matrix of one head: row t is the attention distribution of token t
static float[][] attentionMatrix(float[][] q, float[][] k) {
    int T = q.length;
    double scale = 1 / Math.sqrt(q[0].length);
    float[][] a = new float[T][T];             // zeros stay above the diagonal
    for (int t = 0; t < T; t++) {
        double[] s = new double[t + 1];
        double max = Double.NEGATIVE_INFINITY, sum = 0;
        for (int j = 0; j <= t; j++) {
            s[j] = dot(q[t], k[j]) * scale;
            max = Math.max(max, s[j]);
        }
        for (int j = 0; j <= t; j++) {
            s[j] = Math.exp(s[j] - max);
            sum += s[j];
        }
        for (int j = 0; j <= t; j++) a[t][j] = (float) (s[j] / sum);
    }
    return a;
}` },
    analogy: 'A traffic matrix in a service mesh. A row is the calling service, a column is the service it calls, and a cell holds the share of its outgoing requests, so a row adds up to 100%. Zeros above the diagonal mean that a service calls only itself and services deployed before it. And likewise, a share of traffic does not say how much that dependency affected the response.',
    without: 'If all weights are made equal, every token gets a plain average of all earlier ones. The important word dissolves among the rest, and long-range dependencies disappear.',
  },
  {
    id: 'multi-head',
    what: {
      beginner: 'Several views of the text at once. One may track who performs an action, another what an adjective belongs to, a third what has just happened. Then all the observations are combined.',
      engineer: 'Attention run in parallel in $H$ subspaces. A vector of size $d$ is split into heads of $d/H$ dimensions, each computes its own attention matrix, and the results are concatenated and multiplied by $W_O$. Mini-GPT has 4 heads of 24 dimensions.',
      deep: 'Softmax forces a head to divide one unit of attention among all targets, so several independent relations need several heads. The number of multiplications is almost the same as for one full-width head. Variants differ in the number of K and V heads: **MHA** (as many as Q), **GQA** (one per group), **MQA** (one for all).',
    },
    why: 'Several relations exist between words at the same time: grammatical, semantic, positional. A single attention matrix would average them out.',
    how: {
      beginner: 'Like several editors reading the same text: one watches the grammar, another the facts, a third the style. Their notes are merged into one conclusion. Nobody assigns the roles: they emerge on their own during training.',
      engineer: '- We reshape $Q$, $K$, $V$ from `[T, d]` to `[H, T, d/H]`.\n- Each head independently computes its softmax and weighted sum.\n- We concatenate the results back into `[T, d]`.\n- We multiply by $W_O$: this is where data from different heads is mixed.',
      deep: 'GQA shrinks the KV cache proportionally: Llama 3 8B has 32 Q heads and 8 KV heads, so the cache is four times smaller than it would be with MHA, and the quality is almost the same. MLA (DeepSeek-V2 and V3) compresses K and V into a shared latent vector. Some heads can be removed after training with almost no loss. For tensor parallelism it is convenient for the number of heads to be a multiple of the number of GPUs: whole heads are distributed across the cards.',
    },
    io: { in: 'Normalized hidden states `[T, d]`', out: 'The combined result of all heads `[T, d]`' },
    related: [
      { id: 'self-attention', how: 'the computation each individual head performs' },
      { id: 'attention-matrix', how: 'every head has its own' },
      { id: 'qkv', how: 'the projections that are split between the heads' },
      { id: 'kv-cache', how: 'its size depends directly on the number of K and V heads' },
      { id: 'tensor-parallel', how: 'distributes the heads across several GPUs' },
    ],
    example: 'Mini-GPT: $d = 96$, $H = 4$. A token vector is split into 4 parts of 24 numbers. One head may look at the previous word, another at the subject. After concatenation there are 96 numbers again.',
    formula: { tex: '\\mathrm{head}_i = \\mathrm{Attention}(XW_Q^{(i)}, XW_K^{(i)}, XW_V^{(i)}), \\quad \\mathrm{MHA}(X) = [\\,\\mathrm{head}_1; \\dots; \\mathrm{head}_H\\,]\\, W_O', note: '$W_Q^{(i)}, W_K^{(i)}, W_V^{(i)}$ are the parts of the projections for head $i$, `[ ; ]` is concatenation along the last dimension, $W_O$ is the output projection `[d, d]`.' },
    code: { lang: 'python', src: `import numpy as np

def multi_head(x, wq, wk, wv, wo, H=4):
    T, d = x.shape                                  # [T, 96]

    def split(m):                                   # [T, 96] -> [H, T, 24]
        return m.reshape(T, H, d // H).transpose(1, 0, 2)

    q, k, v = split(x @ wq), split(x @ wk), split(x @ wv)
    q, k = rope(q), rope(k)

    scores = q @ k.transpose(0, 2, 1) / np.sqrt(d // H)    # [H, T, T]
    future = np.triu(np.ones((T, T), dtype=bool), k=1)
    scores[:, future] = -np.inf                     # causal mask

    heads = softmax(scores, axis=-1) @ v            # [H, T, 24]
    merged = heads.transpose(1, 0, 2).reshape(T, d)
    return merged @ wo                              # mix data across heads` },
    analogy: 'Scatter-gather in an API aggregator. The request goes in parallel to the price, stock and review services; each works with its own projection of the data and knows nothing about the others. The aggregator ($W_O$) combines the responses into one DTO. GQA is when several services read a shared replica instead of each keeping its own copy.',
    without: 'With a single head a layer would have only one attention distribution per token. Tracking the same relations would take more layers, and layers run sequentially.',
  },
  {
    id: 'residual',
    what: {
      beginner: 'A bypass path around every processing step. A step does not replace what is already known; it adds its own refinement.',
      engineer: 'Adding the input of a sublayer to its output: $y = x + F(x)$. Each sublayer writes only a correction into the shared vector. A transformer layer has two such additions: after attention and after the FFN.',
      deep: 'The identity path adds an identity matrix $I$ to the derivative, so the gradient reaches the first layers even through dozens of blocks. The whole chain of additions is called the **residual stream**: components read from it and write to it, so the state before the final normalization decomposes into a sum of contributions from every head and every FFN.',
    },
    why: 'Without a bypass path, very deep networks train poorly: the gradient fades or explodes, and extra layers only make the result worse. With it, a redundant layer changes nothing in the worst case.',
    how: {
      beginner: 'Like notes in the margins of a document. The original text stays in place, and each editor adds comments. If an editor has nothing to add, the document is not spoiled.',
      engineer: '- We keep $x$.\n- We compute $F(\\mathrm{Norm}(x))$, where $F$ is attention or the FFN.\n- We add the result to $x$ element by element.\n\nThe shapes must match, so the width $d$ is the same throughout the model.',
      deep: 'In **pre-norm** the normalization sits inside the branch, and the identity path is clean from input to output. In the **post-norm** of the original transformer it sits on the path itself, which is why deep models needed careful warmup. The variance of the stream grows with every addition, so GPT-2 scaled down the initial weights of the output projections by $\\sqrt{N}$, where $N$ is the number of such additions. Some newer models (Gemma 2, OLMo 2) normalize the branch output before adding it.',
    },
    io: { in: 'The sublayer input $x$ and its result $F(x)$, both `[T, d]`', out: 'Their sum, of the same shape `[T, d]`' },
    related: [
      { id: 'transformer-layer', how: 'contains two such connections' },
      { id: 'hidden-states', how: 'the value that accumulates in the residual stream' },
      { id: 'norm', how: 'keeps the scale of the stream in check before each sublayer' },
      { id: 'backprop', how: 'the gradient travels the identity path without fading' },
    ],
    example: 'A token vector [0.50; −1.00], and the layer computed a correction [0.10; 0.05]. The result is [0.60; −0.95]. If the correction is [0; 0], the vector passes on unchanged.',
    formula: { tex: 'y = x + F(x) \\quad\\Rightarrow\\quad \\frac{\\partial y}{\\partial x} = I + \\frac{\\partial F}{\\partial x}', note: '$F$ is the sublayer together with its normalization, $I$ is the identity matrix. The $I$ term keeps the gradient from vanishing even if $\\partial F / \\partial x$ is small.' },
    code: { lang: 'java', src: `@FunctionalInterface
interface SubLayer { float[][] apply(float[][] x); }

// A sublayer returns a correction, not a new state
static float[][] residual(float[][] x, SubLayer norm, SubLayer f) {
    float[][] delta = f.apply(norm.apply(x));     // pre-norm: x is not modified
    float[][] y = new float[x.length][x[0].length];
    for (int t = 0; t < x.length; t++)
        for (int i = 0; i < y[t].length; i++)
            y[t][i] = x[t][i] + delta[t][i];
    return y;
}

float[][] layer(float[][] x) {
    float[][] h = residual(x, norm1, attention);  // first connection
    return residual(h, norm2, ffn);               // second connection
}` },
    analogy: 'A ledger of entries in billing. Nobody overwrites the balance: every operation adds a row, and the current state is the initial value plus `SUM(amount)`. The contribution of each operation is always visible, and a service that wrote nothing cannot corrupt the balance.',
    without: 'A deep model cannot be trained properly. Nor can the addition be removed from an already trained one: its layers learned corrections, not the full state, so the meaning of a token is lost after the very first layer.',
  },
  {
    id: 'norm',
    what: {
      beginner: 'Leveling the volume. Before each step the numbers are brought to the same scale, so that no word “shouts” or “whispers”.',
      engineer: 'Normalization of each token’s vector separately. **LayerNorm** subtracts the mean, divides by the standard deviation and then applies a learned scale and shift. **RMSNorm** only divides by the root mean square and multiplies by a learned vector $g$. Mini-GPT uses RMSNorm.',
      deep: 'RMSNorm has fewer parameters and operations at practically the same quality, so Llama, Qwen and Mistral chose it. Unlike BatchNorm, its statistics depend neither on the other examples in the batch nor on the text length, so it behaves the same during training and inference.',
    },
    why: 'The residual stream grows from layer to layer. Without normalization the scale of the inputs is unpredictable: softmax saturates, the FFN leaves its comfortable range, and training diverges.',
    how: {
      beginner: 'You work out how large the numbers in the vector are overall and divide each of them by that. The proportions between the numbers stay; only the overall scale changes.',
      engineer: '- For a token vector we compute $r = \\sqrt{\\frac{1}{d}\\sum x_i^2 + \\varepsilon}$.\n- We divide each element by $r$.\n- We multiply element by element by a learned vector $g$ of length $d$.\n\nIn a layer this happens twice: before attention and before the FFN. One more normalization sits before the logit computation.',
      deep: 'Pre-norm stabilizes the training of deep models because it leaves the residual path alone; in exchange, a final normalization is needed before the logits. A sum of squares easily overflows FP16 (maximum 65,504), so it is computed in FP32 even under mixed precision. The term $\\varepsilon$ (usually $10^{-5}$ or $10^{-6}$) guards against division by zero and must match the value the model was trained with. The operation is nonlinear: before the multiplication by $g$, only the direction of the vector remains.',
    },
    io: { in: 'Hidden states `[T, d]` of arbitrary scale', out: 'A `[T, d]` tensor in which each row has a mean square close to 1 (before multiplying by $g$)' },
    related: [
      { id: 'transformer-layer', how: 'contains two normalizations' },
      { id: 'residual', how: 'accumulates a sum whose scale has to be kept in check' },
      { id: 'self-attention', how: 'receives vectors that are already normalized' },
      { id: 'logits', how: 'computed after the final normalization' },
    ],
    example: 'The vector [3; 4]: mean square 12.5, its root ≈ 3.54, result [0.85; 1.13]. The vector [30; 40] gives the same result, because it differs only in scale.',
    formula: { tex: '\\mathrm{RMSNorm}(x)_i = \\frac{x_i}{\\sqrt{\\frac{1}{d}\\sum_{j=1}^{d} x_j^2 + \\varepsilon}} \\cdot g_i', note: '$x$ is the vector of one token, $d$ is its length (96 in mini-GPT), $\\varepsilon$ is a small constant, $g$ is the learned scale.' },
    code: { lang: 'java', src: `// RMSNorm for one token: the same formula as in mini-GPT
static float[] rmsNorm(float[] x, float[] gain) {
    final double eps = 1e-6;
    double sumSq = 0;                       // double: squares grow fast
    for (float v : x) sumSq += (double) v * v;
    double inv = 1.0 / Math.sqrt(sumSq / x.length + eps);

    float[] out = new float[x.length];
    for (int i = 0; i < x.length; i++)
        out[i] = (float) (x[i] * inv * gain[i]);
    return out;
}
// LayerNorm also subtracts the mean and adds a learned shift` },
    analogy: 'Comparing the load profiles of two services, at 100 RPS and 10,000 RPS. Comparing absolute counters is pointless, so you divide them by total traffic and look at the endpoint shares. RMSNorm likewise removes the scale and keeps the proportions, and the vector $g$ is a tuned coefficient for each metric.',
    without: 'The scale of the activations grows from layer to layer. During training the loss explodes or becomes NaN. In a trained model the attention scores break: oversized values make softmax give almost all the weight to one token.',
  },
  {
    id: 'ffn',
    what: {
      beginner: 'The part of a layer where each word is processed on its own, without looking at the others. Here the model applies learned knowledge to what the word has just found out.',
      engineer: 'A small network, the same for all positions: it expands the vector, passes it through a nonlinearity and compresses it back. The modern variant is **SwiGLU**, with three matrices and a gate. In mini-GPT the sizes are `96 → 192 → 96`.',
      deep: 'It holds most of the parameters of a dense model: about 60% of a mini-GPT layer (55,296 of 92,352) and about 81% of a Llama 3 8B layer. An FFN can be viewed as an associative memory: a neuron’s input weights are the pattern it recognizes, and its output weights are the vector it adds to the residual stream (Geva et al., 2021).',
    },
    why: 'Attention moves data between tokens, but it only weights and adds the content. To get a new feature out of it, you need a nonlinear transformation inside the token.',
    how: {
      beginner: 'Like a questionnaire with many checks: “is this about a city?”, “is it a capital?”, “is this a question?”. Every check that fires adds the corresponding information to the word.',
      engineer: '- Two projections: $a = xW_1$ and $b = xW_3$, both `[192]`.\n- The gate: $\\mathrm{SiLU}(a) \\odot b$, element by element.\n- $W_2$ brings the vector back to size `[96]`.\n- The result is added to the residual stream.\n\nPositions are independent, so all tokens are processed in parallel.',
      deep: 'The classic FFN had a hidden width of $4d$ and ReLU or GELU. SwiGLU has a third matrix, so the width is reduced to about $\\frac{8}{3}d$ to keep the parameter count. In **MoE** the single FFN is replaced by a set of experts, and a router picks only some of them for each token: 2 of 8 in Mixtral 8x7B. The computation per token is small compared with the total parameter count, but all the experts have to be in memory. During decode with a small batch, the time is set by reading the weights from VRAM, not by the multiplications themselves.',
    },
    io: { in: 'The normalized vector of each token, `[T, d]`', out: 'A correction to that vector, `[T, d]`' },
    related: [
      { id: 'self-attention', how: 'prepares the data the FFN processes within a token' },
      { id: 'activation', how: 'the SiLU nonlinearity inside the gate' },
      { id: 'transformer-layer', how: 'the second half of every layer' },
      { id: 'parameters', how: 'in a dense model most of them belong to the FFN' },
      { id: 'matmul', how: 'three matrix multiplications are almost the whole cost of the FFN' },
    ],
    example: 'Simplified: after attention, the token “France” already carries the feature “the capital is being asked about”. The FFN recognizes this combination and adds to the vector a direction close to “Paris”.',
    formula: { tex: '\\mathrm{FFN}(x) = \\big( \\mathrm{SiLU}(xW_1) \\odot xW_3 \\big)\\, W_2, \\qquad \\mathrm{SiLU}(z) = \\frac{z}{1 + e^{-z}}', note: '$W_1, W_3$ are `[96, 192]` matrices, $W_2$ is a `[192, 96]` matrix, $\\odot$ is element-wise multiplication. The sizes are for mini-GPT.' },
    code: { lang: 'java', src: `// SwiGLU for one token: 96 → 192 → 96
static float[] ffn(float[] x, float[][] w1, float[][] w3, float[][] w2) {
    float[] gate = matmul(x, w1);           // how strongly the check fired
    float[] hidden = matmul(x, w3);         // what exactly to add
    for (int i = 0; i < hidden.length; i++)
        hidden[i] *= silu(gate[i]);
    return matmul(hidden, w2);              // back to the model width
}

static float silu(float z) { return (float) (z / (1 + Math.exp(-z))); }

// y = x · W, where W has shape [in][out]
static float[] matmul(float[] x, float[][] w) {
    float[] y = new float[w[0].length];
    for (int i = 0; i < x.length; i++)
        for (int j = 0; j < y.length; j++) y[j] += x[i] * w[i][j];
    return y;
}` },
    analogy: 'A rule engine such as Drools. Each of the 192 hidden neurons is a rule: `when` is a match between the vector and a pattern, `then` is a certain contribution to the state. The differences: nobody writes the rules by hand, they fire partially, and the result is the sum of all contributions.',
    without: 'The model could still copy and mix information, but it would lose most of the learned facts and complex features. Theoretical analysis shows that if both the FFN and the residual connections are removed, pure attention quickly makes the vectors of all tokens identical.',
  },
  {
    id: 'weights-biases',
    what: {
      beginner: 'Numbers the model tuned during training. A weight says how important a certain signal is. A bias raises or lowers the threshold at which the signal starts to act.',
      engineer: '**Weights** are the elements of the matrices that inputs are multiplied by. **Biases** are vectors added after the multiplication: $y = xW + b$. Linear layers in modern LLMs mostly have no biases: Llama, Mistral and this application’s mini-GPT have only weights.',
      deep: 'A bias makes the transformation affine: the line does not have to pass through zero. In a deep network with normalization it is of little use, and dropping it simplifies the code and, as the PaLM authors observed, stabilizes the training of large models. There are exceptions: GPT-2 had biases in all the linear layers of a block, and Qwen2 kept them in the Q, K and V projections.',
    },
    why: 'Everything the model has learned is written in these numbers. The inference code is almost the same for many models; what differs is the content of the matrices.',
    how: {
      beginner: 'Like a recipe: the weights are the amount of each ingredient, and the bias is the pinch of salt that always goes in. Training changes the recipe little by little until the dish turns out well.',
      engineer: '- Each output is a weighted sum of the inputs: $y_j = \\sum_i x_i W_{ij} + b_j$.\n- A weight with a large magnitude makes an input influential, the sign sets the direction of the influence, and a weight near zero almost switches it off.\n- During training the optimizer changes the weights along the gradient; during inference they are fixed.',
      deep: 'A single weight rarely has an understandable meaning, because features are distributed over many neurons. The matrices have redundancy, and this is exploited: **LoRA** fine-tunes a model with a low-rank correction $W + AB$ without changing the original, and quantization compresses weights from 16 to 4 bits with a moderate loss of quality. What hampers it most are isolated very large values. Weight decay is usually not applied to biases or normalization parameters.',
    },
    io: { in: 'An input vector `[in]`', out: 'An output vector `[out]`; the layer stores in × out weights and, if present, out biases' },
    related: [
      { id: 'parameters', how: 'the common name for all the weights and biases of a model' },
      { id: 'neuron', how: 'one column of weights and one bias make a neuron' },
      { id: 'param-init', how: 'sets the weight values before training starts' },
      { id: 'gradient-descent', how: 'changes the weights step by step to reduce the error' },
      { id: 'quantization', how: 'stores the same weights in fewer bits' },
    ],
    example: 'Input [2; 3], weights [0.5; −1], bias 4: 2 · 0.5 + 3 · (−1) + 4 = 2. Without the bias it would be −2, and after ReLU the neuron would output zero.',
    formula: { tex: 'y_j = \\sum_{i=1}^{n} x_i W_{ij} + b_j', note: '$x$ is an input of length $n$, $W_{ij}$ is the weight of the connection between input $i$ and output $j$, $b_j$ is the bias (most modern LLMs have none).' },
    code: { lang: 'java', src: `// A linear layer y = x · W + b. Modern LLMs usually have no bias
final class Linear {
    private final float[][] w;       // [in][out]
    private final float[] bias;      // null if the model has no biases

    Linear(float[][] w, float[] bias) { this.w = w; this.bias = bias; }

    float[] forward(float[] x) {
        float[] y = bias == null ? new float[w[0].length] : bias.clone();
        for (int i = 0; i < x.length; i++)
            for (int j = 0; j < y.length; j++)
                y[j] += x[i] * w[i][j];
        return y;
    }

    int parameterCount() {
        return w.length * w[0].length + (bias == null ? 0 : bias.length);
    }
}` },
    analogy: 'Scoring in an anti-fraud system: feature values are multiplied by coefficients, added up and compared with a threshold. The weights say how suspicious a new country or a night-time hour is, and the bias sets the base risk of a transaction with no features at all. The coefficients are fitted by training on history, not by an analyst.',
    without: 'Without weights only the empty architecture code remains. Without biases a modern model works fine: if needed, a constant component can be carried by one of the directions of the residual stream.',
  },
  {
    id: 'parameters',
    what: {
      beginner: 'All the numbers the model has learned. When people say “an 8 billion model”, they mean the count of exactly these numbers.',
      engineer: 'The set of trained tensors: embeddings, attention and FFN matrices, normalization vectors. This application’s mini-GPT has 443,232 parameters, that is, 1.77 MB in FP32. The count multiplied by the size of a number gives the minimum memory for the weights.',
      deep: 'Parameters are found by the gradient, while hyperparameters (number of layers, learning rate) are set by a person. The count alone describes quality poorly: the data and the amount of training and fine-tuning matter too. The Chinchilla paper showed that under a fixed compute budget, parameters and the number of training tokens should be scaled up together. In MoE, all parameters and the ones active per token are counted separately.',
    },
    why: 'The parameter count determines how many patterns a model can store, how much VRAM it needs and how fast it generates. Hardware selection starts from this figure.',
    how: {
      beginner: 'At first all the numbers are random. During training the model makes mistakes many times, and after each mistake the numbers are adjusted a little. Then they are “frozen” and only used.',
      engineer: 'We count mini-GPT by the shapes of its matrices:\n- embeddings: 768 × 96 = 73,728;\n- attention of one layer: 4 × 96 × 96 = 36,864;\n- FFN of one layer: 3 × 96 × 192 = 55,296;\n- two RMSNorms: 2 × 96 = 192.\n\nFour layers give 369,408, and the final normalization another 96. The logit matrix is shared with the embeddings, so it adds nothing. The total is 443,232.',
      deep: 'Memory for weights: FP16 and BF16 take 2 bytes per parameter, INT8 takes 1, INT4 about 0.5. A model with 8 billion parameters takes about 16 GB in BF16, and the KV cache needs space on top of that. Training in FP32 with AdamW needs about 16 bytes per parameter: the weight itself, the gradient and two moments. During decode every token requires reading all the active weights, so the speed of a single stream is limited by memory bandwidth divided by the model size.',
    },
    io: { in: 'A weights file (for example, `safetensors`) and the architecture configuration', out: 'A set of named tensors ready for computation' },
    related: [
      { id: 'weights-biases', how: 'make up almost the whole parameter count' },
      { id: 'param-init', how: 'sets the random initial values' },
      { id: 'vram', how: 'must hold all the weights and the KV cache' },
      { id: 'quantization', how: 'reduces the size of each parameter' },
      { id: 'hidden-states', how: 'the data of one request, whereas parameters are shared by all' },
    ],
    example: 'Llama 3 8B has 8.03 billion parameters. In BF16 that is 8.03 billion × 2 bytes ≈ 16 GB, in INT4 about 4 GB without overhead data.',
    formula: { tex: 'N = V d + L\\,(4d^2 + 3\\, d\\, d_{ff} + 2d) + d', note: '$V$ is the vocabulary size, $d$ the model width, $L$ the number of layers, $d_{ff}$ the hidden width of the FFN. The formula is for a model without biases or GQA, with a matrix shared between embeddings and logits, as in mini-GPT.' },
    code: { lang: 'python', src: `def count_params(V, d, L, heads, kv_heads, d_ff, tied):
    head = d // heads
    attn = 2 * d * d + 2 * d * (kv_heads * head)   # Q, O and K, V
    ffn = 3 * d * d_ff                             # W1, W3, W2 in SwiGLU
    norms = 2 * d
    embed = V * d * (1 if tied else 2)             # input and maybe output
    return embed + L * (attn + ffn + norms) + d

models = {
    "mini-GPT": count_params(768, 96, 4, 4, 4, 192, tied=True),
    "Llama 3 8B": count_params(128_256, 4096, 32, 32, 8, 14_336, tied=False),
}
for name, n in models.items():
    print(f"{name}: {n:,} parameters, {n * 2 / 1e6:,.1f} MB in BF16")
# mini-GPT: 443,232 parameters, 0.9 MB in BF16
# Llama 3 8B: 8,030,261,248 parameters, 16,060.5 MB in BF16` },
    analogy: 'A PostgreSQL data directory. The engine is common, the value is in the data files, and the schema (`config.json`) must match the content exactly. During inference it is a read-only replica: a `safetensors` file can be opened through mmap, and several processes will read the same copy from the page cache.',
    without: 'What remains is an architecture with random numbers. It performs the same multiplications in the same time but produces a meaningless set of tokens.',
  },
  {
    id: 'hidden-states',
    what: {
      beginner: 'The model’s draft. For each word it keeps a set of numbers with what has been worked out so far, and adds to it at every step.',
      engineer: 'A `[T, d]` tensor that passes through all the layers: at the input it is the embeddings, at the output the vectors the logits are computed from. In mini-GPT each token is described by 96 numbers. Parameters are shared by all requests, while hidden states exist only within one.',
      deep: 'The state of the residual stream after layer $l$. All exchange between layers goes through the width $d$, so it holds more features than it has dimensions: they lie in nearly orthogonal directions (**superposition**). Sparse autoencoders try to decompose such a state into separate understandable features.',
    },
    why: 'The layers need a shared workspace: one writes the feature “this is a question about a capital”, another reads it and writes in the answer.',
    how: {
      beginner: 'At first the draft holds only the word itself. After each step refinements appear: what role it plays, what it relates to, what is most likely to come next. The model picks the next word from the last entry.',
      engineer: '- Start: $x^{(0)}$ are the embeddings.\n- Each layer adds the attention output and the FFN output.\n- After the last layer comes a final RMSNorm.\n- Generation needs only the vector of the last token: the logits are computed from it.',
      deep: 'The **logit lens** multiplies an intermediate state by the logit matrix and shows what the model “would say” if it stopped after that layer; this application’s mini-GPT can compute it for every layer. Text embeddings are obtained from hidden states (the mean over tokens or the last token); hidden states are passed between GPUs in pipeline parallelism and saved for the backward pass. Activation steering adds a vector to the state and changes the model’s behavior without fine-tuning.',
    },
    io: { in: 'Token embeddings `[T, d]`', out: 'Context vectors `[T, d]` after the last layer' },
    related: [
      { id: 'embeddings', how: 'the initial value of the hidden states' },
      { id: 'residual', how: 'the mechanism by which layers add to the state' },
      { id: 'transformer-layer', how: 'reads the state and returns a refined one' },
      { id: 'logits', how: 'computed from the last state' },
      { id: 'embedding-model', how: 'builds the vector of a whole text from such states' },
    ],
    example: 'Simplified, for the text “The capital of France is”: after the early layers the vector of the last token describes the word “is”, after the middle ones the feature “a city name is needed” is added, and after the last ones it is close to the vector of “Paris”.',
    formula: { tex: 'x^{(L)} = x^{(0)} + \\sum_{l=1}^{L} \\left( a^{(l)} + f^{(l)} \\right)', note: '$x^{(0)}$ are the embeddings, $a^{(l)}$ and $f^{(l)}$ are the attention and FFN outputs of layer $l$, $L$ is the number of layers.' },
    code: { lang: 'python', src: `def forward_with_lens(model, ids):
    """A pass through the layers with a look at every intermediate state."""
    x = model.E[ids]                            # [T, 96], embeddings
    states = [x]
    for layer in model.layers:
        x = x + layer.attn(rms_norm(x, layer.g1))
        x = x + layer.ffn(rms_norm(x, layer.g2))
        states.append(x)                        # state after the layer

    for l, h in enumerate(states):              # logit lens
        last = rms_norm(h[-1], model.g_final)   # only the last token
        logits = model.E @ last                 # [768], weight tying
        print(l, model.vocab[int(logits.argmax())])

    return rms_norm(x, model.g_final)           # [T, 96]` },
    analogy: '`ServerWebExchange` in Spring Cloud Gateway. One object passes through a chain of filters; each reads the attributes written by the previous ones and adds its own. The difference: instead of named attributes there are directions in a vector of fixed width, so space is limited and the entries partly overlap.',
    without: 'The layers would have nothing through which to pass on their results. If you zero the states of all tokens halfway through the network, the remaining layers know nothing about the request: it is not in the weights.',
  },
  {
    id: 'logits',
    what: {
      beginner: 'Scores for all the words in the vocabulary: how well each one fits as the next word. A higher score means a better candidate. These are not percentages yet.',
      engineer: 'A vector of length $V$: one number for each token in the vocabulary. It is obtained by multiplying the last hidden state by a `[d, V]` matrix. In mini-GPT this is the same embedding matrix (weight tying), so a logit is the dot product of the state and the token vector.',
      deep: 'Logarithms of probabilities shifted by an unknown constant: $z_i = \\log p_i + C$. A single logit means nothing; the difference carries the meaning: $z_i - z_j = \\log(p_i / p_j)$. At $T = 1$ it is this difference that softmax turns into a ratio of probabilities.',
    },
    why: 'Inside, the model works with vectors, while the answer is made of vocabulary tokens. Logits translate the internal state into a choice among $V$ options.',
    how: {
      beginner: 'The model compares its final entry with the description of each word in the vocabulary. The more similar they are, the higher the score. The scores are then turned into probabilities and a word is picked.',
      engineer: '- We take the hidden state of the last token after the final RMSNorm: `[96]`.\n- We multiply by $E^\\top$: `[96] × [96, 768]` → `[768]`.\n- Then come temperature, filters, softmax and the choice.\n\nDuring training logits are needed for all positions, during generation only for the last one.',
      deep: 'This stage is a convenient place to intervene in generation. **Logit bias** raises or lowers individual tokens, and constrained decoding sets $-\\infty$ for all tokens that would break a grammar or a JSON Schema. Computing logits for the whole prompt is expensive: 8192 positions × 128,256 tokens in FP32 is about 4.2 GB, so servers take only the last one. Weight tying is common in small models (Llama 3.2 1B); large ones more often have a separate `lm_head` matrix. The `logprobs` field in APIs is already the log-softmax of the logits.',
    },
    io: { in: 'The hidden state of the last token `[d]`', out: 'A score vector `[V]`; 768 numbers in mini-GPT' },
    related: [
      { id: 'hidden-states', how: 'the last state, which the logits are computed from' },
      { id: 'embeddings', how: 'with weight tying, provide the matrix to multiply by' },
      { id: 'softmax', how: 'turns logits into probabilities' },
      { id: 'temperature', how: 'divides the logits before softmax' },
      { id: 'loss', how: 'compares logits with the correct token during training' },
    ],
    example: 'Illustrative logits after “The capital of France is”: “ Paris” 9.1; “ city” 5.0; “ London” 3.2. A difference of 4.1 between the first two means that “ Paris” is $e^{4.1} \\approx 60$ times more likely.',
    formula: { tex: 'z_i = \\sum_{j=1}^{d} h_j\\, E_{ij}, \\qquad i = 1, \\dots, V', note: '$h$ is the normalized hidden state of the last token, $E_{ij}$ is an element of the embedding matrix (or of a separate `lm_head`), $z_i$ is the logit of token $i$.' },
    code: { lang: 'java', src: `// Logits: dot product of the state with the embedding of every token
static float[] logits(float[] hidden, float[] finalGain, float[][] E) {
    float[] h = rmsNorm(hidden, finalGain);        // [96]
    float[] z = new float[E.length];               // [768]
    for (int id = 0; id < E.length; id++)
        z[id] = dot(h, E[id]);
    return z;
}

// Constrained decoding: remove tokens that would break the format
static void allowOnly(float[] z, BitSet allowed) {
    for (int id = 0; id < z.length; id++)
        if (!allowed.get(id)) z[id] = Float.NEGATIVE_INFINITY;
}` },
    analogy: '`cost` in a PostgreSQL query plan. It is neither milliseconds nor percent: the number is needed only to compare options and pick one. The planner takes the plan with the lowest `cost`, greedy generation the token with the highest logit. In both cases the absolute value promises nothing.',
    without: 'The model would have a vector but no way to pick a word. It could not be trained either: the loss function compares logits with the correct token.',
  },
  {
    id: 'softmax',
    what: {
      beginner: 'Turns scores into percentages. All the numbers become positive and add up to 100%, and the highest score gets the largest share.',
      engineer: 'A function that maps a vector of arbitrary numbers to a probability distribution: the exponential of each element divided by the sum of the exponentials. In an LLM it works in two places: in every attention head and at the end, on the logits.',
      deep: 'Invariant to shifts: $\\mathrm{softmax}(z + C) = \\mathrm{softmax}(z)$. A difference of logits becomes a ratio of probabilities: $p_i / p_j = e^{z_i - z_j}$. Mathematically, zero is possible only for $z_i = -\\infty$, so every token in the vocabulary has a nonzero chance until top-k or top-p removes it.',
    },
    why: 'Logits can be negative and do not sum to 1, so they are not probabilities. Softmax gives a distribution you can sample from, and it has a simple derivative that is convenient for training.',
    how: {
      beginner: 'Each score is turned into a positive number in such a way that a small lead becomes noticeable. Then each number is divided by the total, which gives the shares.',
      engineer: '- We find the maximum $m$.\n- We compute $e^{z_i - m}$: the largest value equals 1, and overflow is impossible.\n- We divide each by the sum.\n\nFor attention the result is the attention weights; for logits it is the probabilities of the next token.',
      deep: 'Without subtracting the maximum, FP32 overflows already at $z \\approx 89$, and FP16 at $z \\approx 11$. For the loss, **log-softmax** is computed directly through log-sum-exp: a separate softmax and logarithm lose precision on small probabilities. The derivative has the form $p_i(\\delta_{ij} - p_j)$. When the distribution is almost one-hot it tends to zero, which is why attention scores are divided by $\\sqrt{d_{head}}$.',
    },
    io: { in: 'A vector of arbitrary numbers: logits `[V]` or a row of attention scores', out: 'A vector of the same length: values from 0 to 1 that sum to 1' },
    related: [
      { id: 'logits', how: 'the input scores for the last softmax' },
      { id: 'temperature', how: 'changes the sharpness of the distribution before the exponential' },
      { id: 'attention-matrix', how: 'each of its rows is the result of a softmax' },
      { id: 'sampling', how: 'picks a token from the resulting distribution' },
      { id: 'loss', how: 'takes the logarithm of the probability of the correct token' },
    ],
    example: 'Logits [3; 1; 0] → exponentials 20.09; 2.72; 1 → probabilities 84.4%, 11.4%, 4.2%. The logits [103; 101; 100] give exactly the same distribution.',
    formula: { tex: 'p_i = \\frac{e^{z_i - m}}{\\sum_{j=1}^{V} e^{z_j - m}}, \\qquad m = \\max_j z_j', note: '$z$ are the input scores, $p$ the probabilities, $V$ the number of elements. Subtracting $m$ does not change the result but protects against overflow.' },
    code: { lang: 'java', src: `// Numerically stable softmax: subtract the maximum before the exponential
static void softmax(float[] z) {
    float max = Float.NEGATIVE_INFINITY;
    for (float v : z) max = Math.max(max, v);

    double sum = 0;
    for (int i = 0; i < z.length; i++) {
        z[i] = (float) Math.exp(z[i] - max);    // within [0, 1]
        sum += z[i];
    }
    for (int i = 0; i < z.length; i++)
        z[i] = (float) (z[i] / sum);
}` },
    analogy: 'Weights in an nginx `upstream` block: `weight=5` and `weight=1` do not have to add up to 100, because a server’s share of traffic is its weight divided by the sum of weights. Softmax does the same but takes the exponential first. That turns any score, even a negative one, into a positive weight, and a difference of scores into a ratio.',
    without: 'You could still take the token with the largest logit, but you could not pick at random in proportion to the chances. In attention the normalization would disappear, and the size of the result would depend on the number of tokens.',
  },
  {
    id: 'sampling',
    what: {
      beginner: 'Picking the next word from the candidates. The model does not always take the most likely one: it is like spinning a roulette wheel with sectors of different widths.',
      engineer: 'The step that turns a probability distribution into a single token number. **Greedy** takes the maximum, **sampling** picks at random in proportion to the probabilities. Temperature, top-k and top-p modify the distribution before the choice.',
      deep: 'The only deliberately random spot in inference. Yet even greedy can give different answers on a server: the order in which floating-point numbers are added depends on the makeup of the batch, and so do the last digits of the logits. A fixed seed guarantees a repeat only when the logits are identical.',
    },
    why: 'If you always take the maximum, long text becomes monotonous and often gets stuck in loops. A random choice gives variety, and filters cut off clearly bad options.',
    how: {
      beginner: 'Imagine a strip divided into segments: 70% for “blue”, 20% for “azure”, 10% for “gray”. We drop a point on it at random. The segment it lands in determines the word.',
      engineer: '- We divide the logits by the temperature.\n- We apply top-k, top-p or min-p.\n- We compute softmax over the ones that remain.\n- We draw a random $u \\in [0, 1)$ and accumulate probabilities until the sum exceeds $u$.\n- We return the number of the token where we stopped.',
      deep: '**Gumbel-max** gives the same result without an explicit softmax: $\\arg\\max_i (z_i + g_i)$, where $g_i$ is Gumbel noise. The order of the filters affects the result and depends on the library: Hugging Face Transformers applies temperature before top-k and top-p, llama.cpp by default after them. A repetition penalty reduces loops but also punishes repeats that are needed, in code for example. Beam search is hardly used for open-ended generation: the most likely text comes out formulaic.',
    },
    io: { in: 'Logits `[V]`, the parameters `temperature`, `top_k`, `top_p`, a seed', out: 'A single token number' },
    related: [
      { id: 'softmax', how: 'provides the distribution to pick from' },
      { id: 'temperature', how: 'makes the distribution sharper or flatter' },
      { id: 'top-k', how: 'keeps a fixed number of candidates' },
      { id: 'top-p', how: 'keeps candidates by cumulative probability' },
      { id: 'autoregressive', how: 'the chosen token becomes the input of the next step' },
    ],
    example: 'Distribution: “blue” 0.70, “azure” 0.20, “gray” 0.10. The random number 0.83 falls in the range from 0.70 to 0.90, so “azure” is chosen.',
    formula: { tex: 'x = \\min \\Big\\{\\, i : \\sum_{j=1}^{i} p_j > u \\,\\Big\\}, \\qquad u \\sim \\mathcal{U}[0, 1)', note: '$p_j$ is the probability of token $j$ after all filters, $u$ is a random number from the uniform distribution, $x$ is the chosen token.' },
    code: { lang: 'java', src: `// Token choice: greedy, or at random in proportion to the probabilities
static int sample(float[] logits, float temperature, RandomGenerator rnd) {
    if (temperature == 0) return argMax(logits);      // greedy

    float[] p = new float[logits.length];
    for (int i = 0; i < p.length; i++) p[i] = logits[i] / temperature;
    // top-k and top-p go here: rejected tokens get -Infinity
    softmax(p);

    double u = rnd.nextDouble(), cumulative = 0;
    for (int id = 0; id < p.length; id++) {
        cumulative += p[id];
        if (u < cumulative) return id;
    }
    return argMax(p);       // rounding can leave the sum slightly below 1
}` },
    analogy: 'Splitting users between the variants of an A/B experiment 70/20/10. A hash gives a number from 0 to 1, and it falls into one of the segments. The seed plays the role of `userId`: the same input gives the same variant as long as the segment boundaries have not changed.',
    without: 'Only greedy remains: the model always takes the most likely token. For a short factual answer that is enough, but long text becomes formulaic and prone to repetition.',
  },
  {
    id: 'temperature',
    what: {
      beginner: 'A boldness dial. At a low value the model writes predictably. At a high one it takes unexpected words more often, and mistakes along with them.',
      engineer: 'A number $T$ that the logits are divided by before softmax. $T < 1$ sharpens the distribution, $T > 1$ flattens it, $T = 1$ leaves it as the model learned it. The model weights do not change.',
      deep: 'The same parameter as the temperature in the Boltzmann distribution. The ratio of probabilities is raised to a power: $p_i/p_j \\to (p_i/p_j)^{1/T}$. As $T \\to 0$ we get argmax, as $T \\to \\infty$ the uniform distribution. The order of tokens by probability never changes.',
    },
    why: 'Tasks need different amounts of variety: an SQL query should be as reliable as possible, while brainstorming needs different options. Temperature changes this without fine-tuning.',
    how: {
      beginner: 'There are three candidates. When it is “cold”, the favorite gets almost all the chances. When it is “warm”, the chances even out, and even a weaker candidate sometimes wins.',
      engineer: '- We divide each logit by $T$.\n- We compute softmax.\n- We pick a token.\n\nThe differences between logits are divided along with the logits: at $T = 0.5$ they double, at $T = 2$ they are halved. $T = 0$ is handled separately as greedy, because you cannot divide by zero.',
      deep: 'A high temperature inflates the “tail” of the vocabulary: tens of thousands of unlikely tokens together gain noticeable mass. That is why it is combined with top-p or min-p. It adds no knowledge to the model: lower-ranked options just win more often. $T = 0$ guarantees neither correctness nor full reproducibility. The same technique is used in distillation, so that the student model sees the teacher’s soft distribution, and for calibrating the confidence of classifiers.',
    },
    io: { in: 'Logits `[V]` and a number $T$', out: 'Scaled logits `[V]`, ready for softmax' },
    related: [
      { id: 'logits', how: 'they are what gets divided by the temperature' },
      { id: 'softmax', how: 'turns the scaled logits into probabilities' },
      { id: 'top-p', how: 'cuts off the tail that a high temperature inflates' },
      { id: 'sampling', how: 'picks a token from the modified distribution' },
    ],
    example: 'Logits [2; 1; 0]. At $T = 1$: 66.5%, 24.5%, 9.0%. At $T = 0.5$: 86.7%, 11.7%, 1.6%. At $T = 2$: 50.6%, 30.7%, 18.6%.',
    formula: { tex: 'p_i = \\frac{e^{z_i / T}}{\\sum_{j=1}^{V} e^{z_j / T}}', note: '$z_i$ is the logit of token $i$, $T$ is the temperature, $V$ is the vocabulary size.' },
    code: { lang: 'python', src: `import math

def with_temperature(logits, t):
    if t == 0:                               # greedy: all mass on the maximum
        best = logits.index(max(logits))
        return [float(i == best) for i in range(len(logits))]
    scaled = [z / t for z in logits]
    m = max(scaled)                          # overflow protection
    exps = [math.exp(z - m) for z in scaled]
    total = sum(exps)
    return [e / total for e in exps]

for t in (0, 0.5, 1, 2):
    print(t, [round(p, 3) for p in with_temperature([2, 1, 0], t)])
# 0   [1.0, 0.0, 0.0]
# 0.5 [0.867, 0.117, 0.016]
# 1   [0.665, 0.245, 0.09]
# 2   [0.506, 0.307, 0.186]` },
    analogy: 'Client-side load balancing with weight $e^{-\\mathrm{latency}/T}$. With a small $T$ almost all the traffic goes to the fastest instance, with a large one it is spread evenly. The order of instances by speed is the same; only how sharply the balancer reacts to the difference changes.',
    without: 'Only $T = 1$ remains, that is, the distribution as the model learned it. It is often too wide for facts and code and can be too narrow for creative tasks, and the application would have no way to change it.',
  },
  {
    id: 'top-k',
    what: {
      beginner: 'The rule “consider only a few of the best options”. If there are five, the model picks among the top five and ignores the rest of the vocabulary.',
      engineer: 'A filter that keeps the $k$ tokens with the largest logits and assigns $-\\infty$ to the rest. After softmax all the probability is spread over the ones that remain. $k = 1$ is greedy.',
      deep: 'Truncating the tail at a fixed width, regardless of the shape of the distribution. When the model is confident, $k = 50$ lets through dozens of dubious options. When there are hundreds of reasonable continuations, the same threshold throws most of them away. So top-k serves as a coarse safeguard, and finer cutting is done by top-p or min-p.',
    },
    why: 'The vocabulary has tens of thousands of tokens. Each weak candidate is unlikely, but together they give a noticeable chance of a nonsensical word in the middle of a sentence. Top-k removes this risk.',
    how: {
      beginner: 'All candidates are lined up by score. The first few make it to the final, the rest are out. The winner is picked among the finalists according to their chances.',
      engineer: '- We find the $k$-th largest logit.\n- We replace all smaller ones with $-\\infty$.\n- Softmax normalizes the rest by itself.\n\nA full sort is not needed: a min-heap of size $k$ is enough, that is, $O(V \\log k)$.',
      deep: 'On a GPU there is `torch.topk` for this, which handles a whole batch. Equal logits at the boundary are a weak spot: comparing with a threshold can keep more than $k$ tokens. The default value depends on the library: it is traditionally 50 in Hugging Face Transformers and 40 in llama.cpp, and `0` turns the filter off. It is convenient to put top-k first in the chain, so that the following filters work with $k$ elements instead of the whole vocabulary.',
    },
    io: { in: 'Logits `[V]` and an integer $k$', out: 'Logits `[V]` in which all but the $k$ largest equal $-\\infty$' },
    related: [
      { id: 'sampling', how: 'picks a token among those that remain' },
      { id: 'top-p', how: 'an alternative with a variable number of candidates' },
      { id: 'temperature', how: 'changes the chances among the selected tokens' },
      { id: 'logits', how: 'the scores by which tokens are compared' },
    ],
    example: 'Probabilities 0.50; 0.20; 0.15; 0.10; 0.05 and $k = 2$. 0.50 and 0.20 remain. After normalization: 0.71 and 0.29.',
    formula: { tex: '\\tilde p_i = \\begin{cases} \\dfrac{p_i}{\\sum_{j \\in S_k} p_j}, & i \\in S_k \\\\[1em] 0, & i \\notin S_k \\end{cases}', note: '$S_k$ is the set of the $k$ most likely tokens, $\\tilde p_i$ is the probability after the filter.' },
    code: { lang: 'java', src: `// Keep the k largest logits, set the rest to -Infinity
static void topK(float[] logits, int k) {
    if (k <= 0 || k >= logits.length) return;      // filter is off

    // min-heap: the weakest of the current leaders is on top
    PriorityQueue<Float> heap = new PriorityQueue<>(k);
    for (float z : logits) {
        if (heap.size() < k) heap.add(z);
        else if (z > heap.peek()) { heap.poll(); heap.add(z); }
    }

    float threshold = heap.peek();                 // the k-th largest logit
    for (int i = 0; i < logits.length; i++)
        if (logits[i] < threshold) logits[i] = Float.NEGATIVE_INFINITY;
}` },
    analogy: '`ORDER BY score DESC LIMIT k`. PostgreSQL runs such a query as a top-N heapsort: it keeps a heap of $k$ rows and does not sort the whole table. The drawback is shared too: `LIMIT 50` returns 50 rows no matter how many of them are really relevant.',
    without: 'The other filters remain, most often top-p. With none at all, the model takes a token from the tail from time to time, and one out-of-place word drags the rest of the answer along with it.',
  },
  {
    id: 'top-p',
    what: {
      beginner: 'The rule “take as many options as needed to cover, say, 90% of the chances together”. If the model is confident, there are few options. If it hesitates, there are more.',
      engineer: 'Nucleus sampling: the smallest set of the most likely tokens whose probabilities sum to at least the threshold $p$. The rest are discarded and the remainder is normalized. The size of the set changes at every step.',
      deep: 'Adaptive truncation of the tail, proposed by Holtzman et al. (2019) against text degeneration. The threshold applies to the accumulated mass, not to a single token, so on a flat distribution thousands of options can end up in the nucleus. **Min-p** works differently: it keeps tokens with $p_i \\ge m \\cdot p_{max}$, that is, it cuts relative to the leader.',
    },
    why: 'A constant number of candidates does not suit every case: after “The capital of France is” there are only a few reasonable continuations, after “Once upon a time” there are hundreds. Top-p adapts to the model’s confidence.',
    how: {
      beginner: 'The candidates are ordered from the most likely to the weakest, and their chances are added up. As soon as the sum reaches 90%, the set is closed. The choice is made only from it.',
      engineer: '- We compute softmax and sort the probabilities in descending order.\n- We accumulate the sum.\n- The token at which the sum reaches $p$ still stays; all the following ones are discarded.\n- We normalize the remainder and pick.\n\nThe first token always stays, even if its probability is greater than $p$.',
      deep: 'The order relative to temperature matters: if temperature acts first, a high $T$ widens the nucleus; if it acts last, the nucleus is set by the original distribution. A sort in $O(V \\log V)$ is needed, so top-k is often placed in front. Model providers usually advise changing either temperature or top-p, because their effects overlap. The value `top_p = 1` turns the filter off.',
    },
    io: { in: 'Logits `[V]` and a threshold $p$ from 0 to 1', out: 'Logits `[V]` in which tokens outside the nucleus equal $-\\infty$' },
    related: [
      { id: 'top-k', how: 'a coarser filter with a constant number of candidates' },
      { id: 'temperature', how: 'changes the shape of the distribution, and with it the size of the nucleus' },
      { id: 'softmax', how: 'provides the probabilities that are summed' },
      { id: 'sampling', how: 'picks a token from the selected nucleus' },
    ],
    example: 'Probabilities 0.50; 0.25; 0.15; 0.06; 0.04 and $p = 0.85$. The running sum: 0.50; 0.75; 0.90. The threshold is reached, and three tokens remain. With ten tokens of 0.10 each, nine would remain.',
    formula: { tex: 'S_p = \\{1, \\dots, m\\}, \\qquad m = \\min \\Big\\{\\, n : \\sum_{i=1}^{n} p_{(i)} \\ge p \\,\\Big\\}', note: '$p_{(i)}$ are the probabilities sorted in descending order, $S_p$ is the nucleus of $m$ tokens, $p$ is the threshold.' },
    code: { lang: 'java', src: `// Nucleus sampling: smallest set of leaders with a probability sum ≥ p
static void topP(float[] logits, float p) {
    if (p >= 1) return;                              // filter is off
    float[] probs = logits.clone();
    softmax(probs);

    int[] order = IntStream.range(0, probs.length).boxed()
        .sorted(Comparator.comparingDouble(i -> -probs[i]))
        .mapToInt(Integer::intValue).toArray();

    double cumulative = 0;                           // sum before this token
    for (int id : order) {
        if (cumulative >= p) logits[id] = Float.NEGATIVE_INFINITY;
        cumulative += probs[id];
    }
}` },
    analogy: 'Warming a Redis cache: we take the hottest keys until together they cover 90% of requests. With a skewed load a few dozen keys are enough, with a uniform one thousands are needed. The threshold sets the coverage, and the number of keys adapts to the distribution.',
    without: 'You have to rely on top-k with a constant number, or on the whole vocabulary. In the first case extra options remain at confident steps, in the second the model picks a random token from the tail from time to time.',
  },
  {
    id: 'kv-cache',
    what: {
      beginner: 'The model’s memory of the tokens it has already read. Thanks to it, the model does not reread the whole text for every new word.',
      engineer: 'Stored **Key** and **Value** tensors for every layer and every head. A new token computes only its own Q, K and V, and takes the keys and values of earlier tokens from the cache.',
      deep: 'Append-only tensors of shape `[layers, 2, batch, kv_heads, seq, head_dim]`. Caching is possible only because the mask is causal: the K and V of a token do not depend on the tokens after it. At long contexts it is the KV cache, not the weights, that limits the number of parallel requests on a GPU.',
    },
    why: 'Without a cache, generating $n$ tokens would require running the whole prefix through the network again at every step. The cache trades memory for computation.',
    how: {
      beginner: 'The model reads the request once and takes notes on every token. After that, to add a word, it looks at the notes instead of reading everything from the start.',
      engineer: '- **Prefill**: the whole prompt goes through in parallel, and K and V are written to the cache.\n- **Decode**: at each step a single token goes through the network. Its K and V are appended to the cache, and Q is multiplied by all the stored keys.',
      deep: 'The size grows linearly with context length and batch size. It is reduced by GQA/MQA (fewer K and V heads), by quantizing the cache to INT8/INT4 and by a sliding window. Servers such as vLLM store the cache in pages (PagedAttention) to avoid fragmentation and reuse a shared prefix between requests (prefix caching).',
    },
    io: { in: 'K and V of the new token, shape `[heads, 1, head_dim]` for every layer', out: 'K and V of all earlier tokens, shape `[heads, seq, head_dim]`' },
    related: [
      { id: 'self-attention', how: 'reads the keys and values of earlier tokens from the cache' },
      { id: 'autoregressive', how: 'this loop is what makes the cache worthwhile' },
      { id: 'vram', how: 'the cache lives in video memory and competes with the weights for space' },
    ],
    example: 'The prompt has 1000 tokens, the answer 100. Without a cache the model would process about 105,000 tokens, with a cache 1100.',
    formula: { tex: 'M_{KV} = 2 \\cdot L \\cdot n_{kv} \\cdot d_{head} \\cdot T \\cdot B \\cdot b', note: '$2$ stands for K and V, $L$ is the number of layers, $n_{kv}$ the number of KV heads, $T$ the context length, $B$ the batch, $b$ the bytes per number.' },
    code: { lang: 'java', src: `// One layer: append K and V of the new token, read all earlier ones
final class KvCache {
    private final float[][] keys, values; // [seq][headDim]
    private int length;

    void append(float[] k, float[] v) {
        keys[length] = k;
        values[length++] = v;
    }

    float[] attend(float[] q) {
        float[] scores = new float[length];
        for (int i = 0; i < length; i++)
            scores[i] = dot(q, keys[i]) / sqrt(q.length);
        return weightedSum(softmax(scores), values);
    }
}` },
    analogy: 'A materialized view over an event log. The history of events is immutable, so the aggregate can be updated from the latest event instead of rereading the whole Kafka topic from offset zero.',
    without: 'The answers would stay the same, but each next token would cost more and more: the total work grows from $O(n)$ to $O(n^2)$ token passes through the network.',
  },
  {
    id: 'autoregressive',
    what: {
      beginner: 'The model writes the answer one piece at a time. It writes one, takes it into account together with everything before it, writes the next, and so on to the end.',
      engineer: 'A loop: forward pass → logits → token choice → the token is added to the input → repeat. It is stopped by the `<eos>` token, a stop sequence or the `max_tokens` limit. The context of mini-GPT is limited to 160 tokens, prompt included.',
      deep: 'A factorization of the joint probability by the chain rule: $P(x \\mid c) = \\prod_t P(x_t \\mid c, x_{<t})$. Training is parallel (teacher forcing with a causal mask), while generation is sequential by definition: the input of step $t$ depends on the result of step $t - 1$. A chosen token cannot be taken back, so an early mistake affects everything after it.',
    },
    why: 'The number of possible answers is astronomical, and each cannot be scored as a whole. Sequential choice reduces the task to a simple question: which token comes next?',
    how: {
      beginner: 'Like a game where a story is built one word at a time, except that there is only one player. Before each new word the player considers everything said earlier. A special end mark means the story is finished.',
      engineer: '- **Prefill**: we process the whole prompt in parallel and fill the KV cache.\n- We take the logits of the last position and pick a token.\n- **Decode**: we feed only this token into the network; the cache supplies the rest of the context.\n- We repeat until a stop condition.\n\nDecode time grows roughly linearly with the length of the answer.',
      deep: 'Prefill is usually compute-bound and decode memory-bandwidth-bound, so they are sometimes split across different GPUs (disaggregated serving). **Speculative decoding** partly gets around the sequential nature: a small model proposes several tokens, the large one checks them in one pass and accepts the leading part it agrees with, and the distribution of the result stays the same. Continuous batching adds and removes requests at every step. An alternative is diffusion language models, which refine many tokens in parallel but are so far less common.',
    },
    io: { in: 'Prompt tokens `int[T]` and sampling parameters', out: 'Answer tokens, one per iteration' },
    related: [
      { id: 'kv-cache', how: 'allows only the one new token to be fed into the network' },
      { id: 'sampling', how: 'ends each iteration by picking a token' },
      { id: 'response', how: 'is made of the tokens chosen in the loop' },
      { id: 'context-window', how: 'limits the number of iterations' },
      { id: 'diffusion', how: 'a different approach: refines the whole result over several steps' },
    ],
    example: '“Why is the sky blue?” → “The” → “ sky” → “ is” → “ blue” → “ because” → … → `<eos>`. To pick “ because”, the model takes into account the question and the four tokens already written.',
    formula: { tex: 'P(x_{1:n} \\mid c) = \\prod_{t=1}^{n} P(x_t \\mid c,\\, x_1, \\dots, x_{t-1})', note: '$c$ is the prompt, $x_t$ is the answer token at step $t$, $n$ is the answer length. Each factor is one pass through the network.' },
    code: { lang: 'python', src: `def generate(model, tok, question, max_new=100, **sampling):
    ids = tok.encode_chat(question)             # <bos><user>...<assistant>
    cache = model.create_cache()
    logits = model.forward(ids, cache)          # prefill: the whole prompt at once

    for _ in range(max_new):
        next_id = sample(logits, **sampling)
        if next_id == tok.eos:                  # the model decided to stop
            return
        yield tok.decode([next_id])             # send to the client right away
        if cache.len == model.ctx:              # 160 tokens in mini-GPT
            return
        logits = model.forward([next_id], cache)    # decode: one token` },
    analogy: 'Keyset pagination: to request the next page you need the last key of the previous one. The requests cannot be parallelized, and the total time is the number of pages times the time of one request. Speculative decoding resembles an optimistic prefetch: pages are fetched by guessed keys, and wrong guesses are thrown away.',
    without: 'The model would give a distribution for only one next token. To get the whole text at once, you would have to guess words independently, and they would not agree with each other, or take a different architecture, such as a diffusion one.',
  },
  {
    id: 'response',
    what: {
      beginner: 'The finished text the user sees. It appears gradually, because the model writes it piece by piece.',
      engineer: 'The sequence of generated tokens turned back into text. Chats usually stream it, often over Server-Sent Events. Along with the text, the API returns the stop reason and the number of input and output tokens.',
      deep: 'A single sample from a distribution: a repeated request may give different text. Token probability reflects how plausible the text is, not whether a statement is true, so a confident tone proves nothing (hallucination). For an application this is untrusted input: the schema is validated, HTML is escaped, code is not executed without a sandbox.',
    },
    why: 'This is the result of the whole pipeline, the reason it exists. Streaming shortens the wait: the first words are visible before the whole answer is ready.',
    how: {
      beginner: 'The model has picked the number of a piece, and the program finds the text by the number and appends it on screen. When the special end mark appears, the answer is ready.',
      engineer: '- We take the string from the vocabulary by the token number.\n- An incomplete UTF-8 character or a possible start of a stop sequence is held in a buffer.\n- The rest is sent to the client.\n- At the end we report the stop reason: end of text, a stop sequence, the token limit or a tool call.\n\nMini-GPT tokens consist of whole characters, so it needs no UTF-8 buffer.',
      deep: 'Latency is described by two metrics: **TTFT** (time to first token, set by the queue and prefill) and **TPOT** (time per each following token). Stopping at the limit gives cut-off text or invalid JSON, so the stop reason must always be checked. The syntax of a structured answer is reliably ensured by constrained decoding, not by a request in the prompt; it does not guarantee that the values are correct. A retry after a cut-off costs a full prefill if the prefix is not in the cache.',
    },
    io: { in: 'The numbers of the chosen tokens, one by one', out: 'Text, the stop reason, the number of input and output tokens' },
    related: [
      { id: 'autoregressive', how: 'the loop that produces the answer tokens' },
      { id: 'token-ids', how: 'the numbers that are turned back into text' },
      { id: 'output-tokens', how: 'the length of the answer in tokens determines time and cost' },
      { id: 'guardrails', how: 'check the text before the user sees it' },
      { id: 'history', how: 'the answer is appended to it before the next request' },
    ],
    example: 'TTFT 0.4 s, TPOT 0.02 s, an answer of 200 tokens: 0.4 + 199 × 0.02 ≈ 4.4 s. Without streaming the user would stare at an empty screen for all that time.',
    formula: { tex: 't = \\mathrm{TTFT} + (n - 1) \\cdot \\mathrm{TPOT}', note: '$t$ is the time to the full answer, $n$ the number of output tokens, $\\mathrm{TTFT}$ the time to first token, $\\mathrm{TPOT}$ the average time for each following one.' },
    code: { lang: 'java', src: `// Streaming: tokens → whole UTF-8 characters → events for the client
String stream(Iterator<Integer> tokens, Vocab vocab, Consumer<String> client) {
    CharsetDecoder utf8 = StandardCharsets.UTF_8.newDecoder();
    ByteBuffer pending = ByteBuffer.allocate(1024);
    CharBuffer text = CharBuffer.allocate(1024);

    while (tokens.hasNext()) {
        int id = tokens.next();
        if (id == vocab.eos()) return "end_of_text";
        pending.put(vocab.bytes(id)).flip();
        utf8.decode(pending, text.clear(), false);  // complete characters only
        pending.compact();                          // a partial one waits
        if (text.flip().hasRemaining()) client.accept(text.toString());
    }
    return "max_tokens";                            // answer cut off by the limit
}` },
    analogy: '`206 Partial Content` in HTTP. The status is successful and the bytes are correct, but it is not the whole resource, and the client has to check the headers. An answer stopped by the token limit is the same: the text reads fine, but it is cut off. And streaming is a `Flux<ServerSentEvent>` instead of one JSON.',
    without: 'Without the reverse conversion the user would get an array of numbers. Without the stop reason the application would treat cut-off answers as complete.',
  },
];
