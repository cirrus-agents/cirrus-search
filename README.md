<h3 align="center">
  <picture>
    <source media="(max-width: 620px) and (prefers-color-scheme: dark)" srcset="docs/assets/readme-masthead-mobile-dark.png">
    <source media="(max-width: 620px)" srcset="docs/assets/readme-masthead-mobile.png">
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme-masthead-dark.png">
    <img src="docs/assets/readme-masthead.png" width="840" alt="Cirrus-Search — Training at the Capability Frontier: Self-Improving Search Agents via Policy-Guided Task Synthesis">
  </picture>
</h3>

<p align="center">
  <a href="https://siqi.fyi/" target="_blank" rel="noopener">Siqi&nbsp;Miao</a><sup>1,2</sup> &ensp;
  <a href="https://xuehan-xiong.github.io/" target="_blank" rel="noopener">Xuehan&nbsp;Xiong</a><sup>2</sup> &ensp;
  <a href="https://www.linkedin.com/in/youbao-tang-8a154285/" target="_blank" rel="noopener">Youbao&nbsp;Tang</a><sup>2</sup> &ensp;
  <a href="https://www.linkedin.com/in/bo-wu-2384bb4/" target="_blank" rel="noopener">Bo&nbsp;Wu</a><sup>2</sup> &ensp;
  <a href="https://sites.google.com/view/panli-purdue" target="_blank" rel="noopener">Pan&nbsp;Li</a><sup>1,3</sup> &ensp;
  <a href="https://www.linkedin.com/in/ting-yu-2954b94/" target="_blank" rel="noopener">Ting&nbsp;Yu</a><sup>2</sup>
</p>

<p align="center">
  <sup>1</sup>&nbsp;<picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/georgia-tech-dark.png"><img src="docs/assets/georgia-tech.png" height="22" align="middle" alt="Georgia Institute of Technology"></picture> &emsp;
  <sup>2</sup>&nbsp;<picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/google-cloud-ai-dark.png"><img src="docs/assets/google-cloud-ai.png" height="29" align="middle" alt="Google Cloud AI"></picture> &emsp;
  <sup>3</sup>&nbsp;<picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/google-research-dark.png"><img src="docs/assets/google-research.png" height="21" align="middle" alt="Google Research"></picture>
</p>

<p align="center">Trained on Google Cloud’s Managed Training Clusters (<a href="https://docs.cloud.google.com/gemini-enterprise-agent-platform/machine-learning/training/training-clusters/overview">MTC&nbsp;↗</a>).</p>

<p align="center">
  <a href="https://arxiv.org/abs/2612.28290"><img src="docs/assets/button-paper.png" height="46" alt="Paper"></a>&nbsp;<a href="https://huggingface.co/cirrus-agents/Cirrus-Search-35B"><img src="docs/assets/button-hugging-face.png" height="46" alt="Hugging Face"></a>
  <a href="https://github.com/cirrus-agents/cirrus-search"><img src="docs/assets/button-github.png" height="46" alt="GitHub"></a>&nbsp;<a href="https://cirrus-agents.github.io/cirrus-search/"><img src="docs/assets/button-website.png" height="46" alt="Website"></a>
</p>

## Abstract

Search lets agents investigate questions beyond their training data by piecing together evidence across pages. Through post-training, agents can learn to retain findings over long searches, judge when the evidence supports an answer, and choose tools and queries to fill remaining gaps. Developing these skills, however, requires repeated, potentially costly searches and questions that remain challenging as the agent improves. We therefore train Cirrus-Search-35B from Qwen3.5-35B-A3B, using the agent’s own search attempts to refine the questions it trains on next. To make these searches affordable, we build a local environment that approximates live web search over 645 million documents so the agent can train locally and generalize to live search tasks. During question synthesis, evidence graphs from hyperlinked Wikipedia articles supply the clues, and local searches reveal how difficult the questions are for the agent. We propose two synthesis loops for different training stages: a high-throughput loop screens drafts in batches, while a verification-guided loop checks each clue against its source and searches for higher quality and difficulty. We use easier questions from the first loop for a cold start with supervised fine-tuning (SFT), then use asynchronous reinforcement learning (RL) on harder questions. During RL, our outcome-gated reward credits only correct answers, based on how fully the final report covers graph-derived claims and how well context compression preserves those supported by the evidence gathered so far. On our internal evaluation set, the first RL round raises the score from 46.8% after SFT to 69.6%. After the updated policy guides further synthesis, a second RL round brings it to 73.1%. On public benchmarks, Cirrus-Search-35B achieves 95.5% on fixed-corpus BrowseComp-Plus. With live search, it scores 85.6% on BrowseComp, 55.4% on text-only Humanity’s Last Exam with tools, and 88.0% on DeepSearchQA, placing it among the leading search agents with at most 35B parameters. Its multi-agent configuration, Cirrus-Search-35B-M, further raises the three live scores to 89.1%, 59.4%, and 90.9%, respectively, rivaling many frontier models.

## Planned releases

- **Inference harness.** We will release our inference harness for Cirrus-Search-35B, along with an example for running the agent on your own questions.
- **Model weights.** We plan to publish the checkpoint in the [Cirrus-Search-35B model repository on Hugging Face](https://huggingface.co/cirrus-agents/Cirrus-Search-35B).
- **Training tasks.** We plan to share a subset of our SFT and RL question–answer pairs on Hugging Face.

The repository’s source code is licensed under the [Apache License 2.0](LICENSE).

## Citation

```bibtex
@misc{miao2026cirrussearch,
  author = {Siqi Miao and Xuehan Xiong and Youbao Tang and Bo Wu and Pan Li and Ting Yu},
  title  = {Training at the Capability Frontier: Self-Improving Search Agents via Policy-Guided Task Synthesis},
  year   = {2026},
  eprint = {2612.28290},
  archivePrefix = {arXiv},
  url    = {https://arxiv.org/abs/2612.28290}
}
```
