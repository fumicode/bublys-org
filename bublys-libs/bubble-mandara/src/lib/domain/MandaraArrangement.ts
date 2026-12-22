import { Mandara, type MandaraPlain } from './Mandara.js';
import { Viewpoint } from './Viewpoint.js';

export type MandaraArrangementState = {
  readonly id: string;
  /** 泡の木（インスタンスで持つ。保存形は MandaraArrangementPlain） */
  readonly mandara: Mandara;
  /** そのとき、どの泡の中にいたか */
  readonly currentId: string;
};
export type MandaraArrangementPlain = {
  readonly id: string;
  readonly mandara: MandaraPlain;
  readonly currentId: string;
};

/** scope（海）ごとに 1 つなので、id は固定でよい */
export const MANDARA_ARRANGEMENT_ID = 'mandara';
export const MANDARA_ARRANGEMENT_TYPE = 'mandara-arrangement';

/**
 * 世界線に置く「曼荼羅の姿」。節目は言葉で言えるもの 2 つ：
 *   - 木が変わった（開いた・閉じた・並べ替えた・中へ入れた）
 *   - 居る泡が変わった（入った・出た）
 * カーソルの位置と膜の開閉は節目にしない（1 マス送るたびに「戻る」が 1 つ増えては使えない）。
 */
export class MandaraArrangement {
  constructor(readonly state: MandaraArrangementState) {}

  static of(mandara: Mandara, viewpoint: Viewpoint): MandaraArrangement {
    return new MandaraArrangement({ id: MANDARA_ARRANGEMENT_ID, mandara, currentId: viewpoint.currentId });
  }
  get id() { return this.state.id; }
  get mandara() { return this.state.mandara; }
  /**
   * その姿での視点（居た泡が残っていなければ根）。
   * 膜の開閉は記録していないので、**居る泡の膜は開いた状態で戻す** ── 戻った先ですぐ使えるように。
   */
  get viewpoint(): Viewpoint {
    const m = this.state.mandara;
    return Viewpoint.at(m.has(this.state.currentId) ? this.state.currentId : m.rootId).enter(m);
  }
  /** 何が開いているかの要約（世界線の節の札に使う） */
  get count(): number { return this.state.mandara.size; }

  /**
   * 姿を見分ける印。「触った時刻」は含めない
   * ── カーソルを送るだけで変わる値なので、含めると眺めただけで節が増える。
   */
  get seal(): string {
    const m = this.state.mandara;
    return JSON.stringify({
      root: m.rootId,
      at: this.state.currentId,
      bubbles: m.all().map((b) => {
        const { touched: _touched, ...rest } = b.toPlain();
        return rest;
      }).sort((a, b) => (a.id < b.id ? -1 : 1)),
    });
  }

  toPlain(): MandaraArrangementPlain {
    return { id: this.state.id, mandara: this.state.mandara.toPlain(), currentId: this.state.currentId };
  }
  static fromPlain(plain: MandaraArrangementPlain): MandaraArrangement {
    return new MandaraArrangement({ id: plain.id, mandara: Mandara.fromPlain(plain.mandara), currentId: plain.currentId });
  }
}
